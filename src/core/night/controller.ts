import { Population, type Friend } from '../sheep/population.ts'
import { advanceNight, sleepWindow, wake, type Night, type Settings } from './session.ts'
import type { openNightStore } from '../../storage/nightStore'

type Store=Awaited<ReturnType<typeof openNightStore>>
export class NightController {
  record?:Night
  world?:Population
  records=new Map<string,Night>()
  friends=new Map<string,Friend>()
  error=''
  notice=''
  onChange=()=>{}
  capture?:()=>Pick<Night,'camera'|'sceneryTime'>
  onTransition?:()=>void
  // Audio can subscribe when the approved soundtrack is available.
  onFadeAudio?:(durationMs:number)=>void
  private checkpoint=0
  private hidden=false
  private noticeUntil=0
  private future?:Night
  private writes=new Set<Promise<void>>()
  private failed?:Night
  readonly store:Store
  settings:Settings
  readonly now:()=>number
  constructor(store:Store, settings:Settings, now:()=>number) {
    this.store=store
    this.settings=settings
    this.now=now
  }

  async open(){
    const [active,records,friends]=await Promise.all([this.store.active(),this.store.nights(),this.store.friends()])
    records.forEach(n=>this.records.set(n.id,n))
    friends.forEach(f=>this.friends.set(f.id,f))
    const t=this.now()
    if(active){
      if(t<active.start && active.phase!=='complete'){this.future=active;return}
      const current=t>=active.start && t<active.end
      if(active.phase==='ending')active.phase=active.ending==='quiet' && current?'suspended':'complete'
      if(t>=active.end && active.phase!=='complete'){
        active.ending??='dawn';active.phase='complete'
        this.records.set(active.id,active)
        await this.store.save(active)
      }else if(current && active.phase!=='complete'){
        this.attach(active)
        if(active.phase==='suspended')this.resume()
        else this.tick()
        return
      }else if(active.phase==='complete' && active.ending){
        this.records.set(active.id,active)
        await this.store.save(active)
      }
    }
    this.tick()
  }
  private attach(n:Night){
    this.record=n
    this.world=new Population(n.start,(n.end-n.start)/60000,n.settings.interval,this.now,Math.random,
      n.population,[...this.friends.values()])
    this.world.visibility(this.hidden || n.phase!=='active')
    this.checkpoint=this.now()
  }
  save(){
    const n=this.record,w=this.world
    if(!n || !w)return
    n.population=w.snapshot()
    if(this.capture && (n.phase==='active'||n.phase==='check'))Object.assign(n,this.capture())
    for(const f of w.friends.values())this.friends.set(f.id,f)
    if(n.ending)this.records.set(n.id,structuredClone(n))
    this.checkpoint=this.now()
    this.persist(n)
  }
  private persist(n:Night){
    const pending=this.store.save(n).then(()=>{
      if(this.failed?.id===n.id){this.failed=undefined;this.error='';this.onChange()}
    }).catch(()=>{
      this.failed=n
      this.error='이 기기에 기록을 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.'
      this.onChange()
    })
    this.writes.add(pending)
    void pending.finally(()=>this.writes.delete(pending))
  }
  async flush(){await Promise.all(this.writes)}
  nextReviewNight(){
    const now=this.now()
    if(this.future)return Math.max(this.future.start,this.future.lastActivity,this.future.endingAt)
    const [hour,minute]=this.settings.start.split(':').map(Number)
    let latest=-Infinity
    for(const night of this.records.values())latest=Math.max(latest,night.start)
    const next=new Date(Math.max(now,latest))
    next.setHours(hour,minute,0,0)
    if(+next<=now || next.toDateString()===new Date(latest).toDateString()){
      next.setDate(next.getDate()+1)
      next.setHours(hour,minute,0,0)
    }
    return +next
  }
  retry(){if(this.record)this.save();else if(this.failed)this.persist(this.failed)}
  tick(){
    const t=this.now(), n=this.record
    if(this.notice && t>this.noticeUntil){this.notice='';this.onChange()}
    if(!n){
      if(this.failed || this.writes.size)return
      if(this.future){
        if(t<this.future.start)return
        const saved=this.future
        this.future=undefined
        this.attach(saved)
        this.tick();this.onChange();return
      }
      const window=sleepWindow(t,this.settings)
      if(!window || this.records.get(window.id)?.phase==='complete' || this.hidden)return
      const w=new Population(window.start,(window.end-window.start)/60000,this.settings.interval,this.now,
        Math.random,undefined,[...this.friends.values()])
      this.attach({...window,settings:{...this.settings},phase:'active',lastActivity:t,ending:null,endingAt:0,duration:8000,
        population:w.snapshot(),camera:{x:780,y:555},sceneryTime:0,memoIds:[],stars:[]})
      // Include first-visit metadata, including a possible returning friend.
      for(const f of w.friends.values())this.world!.friends.set(f.id,f)
      this.save();this.onChange();return
    }
    if(t<n.start && n.phase!=='complete'){
      this.save();this.future=n;this.record=undefined;this.world=undefined;this.capture=undefined
      this.onChange();return
    }
    const phase=n.phase
    if(phase==='active' || phase==='check'){
      // Capture night lighting and camera before switching to either ending.
      if(this.capture)Object.assign(n,this.capture())
    }
    advanceNight(n,t,matchMedia('(prefers-reduced-motion: reduce)').matches)
    if(n.phase!==phase){
      this.world!.visibility(this.hidden || n.phase!=='active')
      this.onTransition?.()
      if(n.phase==='ending')this.onFadeAudio?.(n.duration)
      this.save()
      if(n.phase==='complete'){this.record=undefined;this.world=undefined;this.capture=undefined}
      this.onChange();return
    }
    if(!this.hidden && n.phase==='active' && this.world!.poll()){this.save();this.onChange()}
    else if(!this.hidden && n.phase==='active' && (t-this.checkpoint>=5000 || t<this.checkpoint))this.save()
  }
  activity(){
    this.tick()
    const n=this.record
    if(n?.phase==='active')n.lastActivity=this.now()
  }
  visibility(hidden:boolean){
    this.hidden=hidden
    this.world?.visibility(hidden || this.record?.phase!=='active')
    if(hidden)this.save()
    else this.tick()
  }
  resume(){
    const n=this.record
    if(!n)return
    const quiet=n.phase==='suspended'
    if(!wake(n,this.now()))return
    this.world!.visibility(this.hidden)
    if(quiet){this.notice='앗, 아직 잠드신 게 아니었군요?';this.noticeUntil=this.now()+4500}
    this.save();this.onChange()
  }
  rename(id:string,name:string){
    this.activity()
    if(this.record?.phase!=='active' || !this.world?.rename(id,name))return false
    this.save();this.onChange();return true
  }
  count(id:string){
    this.activity()
    if(this.record?.phase!=='active' || !this.world?.count(id))return false
    this.save();this.onChange();return true
  }
}
