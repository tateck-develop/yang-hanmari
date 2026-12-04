import { Population, type Friend } from '../sheep/population.ts'
import { advanceNight, reducedMotion, sleepWindow, wake, type Night, type Settings } from './session.ts'
import type { openNightStore } from '../../storage/nightStore'
import {placeStar,type Memo,type SkyBounds} from './memo.ts'

type Store=Awaited<ReturnType<typeof openNightStore>>
export class NightController {
  record?:Night
  world?:Population
  records=new Map<string,Night>()
  friends=new Map<string,Friend>()
  memos=new Map<string,Memo>()
  private memoWrite?:Promise<boolean>
  private deferredSave=false
  onMemoEvent?:(event:'registered'|'opened',id:string)=>void
  error=''
  notice=''
  freshNight=''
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
    const [active,records,friends,memos]=await Promise.all([this.store.active(),this.store.nights(),this.store.friends(),this.store.memos()])
    memos.forEach(m=>this.memos.set(m.id,m))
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
        else {this.notice='다시 밤의 들판에 돌아왔어요.';this.noticeUntil=t+4000;this.tick()}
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
    if(this.memoWrite)this.deferredSave=true
    else this.persist(n)
  }
  draft(key:string,text:string|undefined){
    const n=this.record
    if(n?.phase!=='active'||this.memoWrite)return
    n.drafts??={}
    if(text===undefined)delete n.drafts[key]
    else n.drafts[key]=text
    this.persist(n,true)
  }
  changeMemo(key:string,action:'save'|'delete',bounds?:SkyBounds):Promise<boolean>{
    this.tick()
    const n=this.record, old=this.memos.get(key)
    if(!n||n.phase!=='active'||this.memoWrite || (key!=='new'&&old?.sessionId!==n.id))return Promise.resolve(false)
    const text=n.drafts?.[key]??old?.text??''
    if((action==='save' && !text.trim()) || (action==='delete' && !old))return Promise.resolve(false)
    const id=old?.id??crypto.randomUUID(),now=this.now()
    const star=old?.star??placeStar(id,n.stars,bounds)
    const memo=action==='save'?{id,sessionId:n.id,text,createdAt:old?.createdAt??now,updatedAt:now,star}:undefined
    const stars=action==='delete'?n.stars.filter(s=>s.memoId!==id):old?n.stars:[...n.stars,star]
    const memoIds=stars.map(s=>s.memoId),drafts={...n.drafts}
    delete drafts[key]
    const links={stars,memoIds}
    const archived=this.records.get(n.id)
    const snapshot={...n,...links,drafts,population:this.world!.snapshot(),...this.capture?.()}
    const write=this.store.save(snapshot,{id,memo},archived && {...archived,...links}).then(()=>{
      if(this.failed?.id===n.id){this.failed=undefined;this.error=''}
      Object.assign(n,links,{drafts})
      const album=this.records.get(n.id)
      if(album)Object.assign(album,links)
      if(memo)this.memos.set(id,memo)
      else this.memos.delete(id)
      if(memo&&!old){
        this.onMemoEvent?.('registered',id)
        if(n.phase==='active'){this.notice='생각 하나, 별이 되어서 떠올랐어요.';this.noticeUntil=this.now()+4000}
      }
      return true
    },()=>{
      if(n.phase!=='active'){
        this.error='메모 변경을 저장하지 못했어요. 이전 기록과 초안을 보존합니다.'
        this.failed=n
      }
      return false
    }).finally(()=>{
      this.memoWrite=undefined
      if(this.deferredSave){this.deferredSave=false;this.persist(n)}
      this.onChange()
    })
    this.memoWrite=write
    return write
  }
  private persist(n:Night,draftOnly=false){
    const partial=draftOnly && !this.failed
    const pending=(partial?this.store.saveDraft(n):this.store.save(n)).then(()=>{
      if(!partial && this.failed?.id===n.id){this.failed=undefined;this.error='';this.onChange()}
    }).catch(()=>{
      this.failed=n
      this.error='이 기기에 기록을 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.'
      this.onChange()
    })
    this.writes.add(pending)
    void pending.finally(()=>this.writes.delete(pending))
  }
  async flush(){await this.memoWrite;await Promise.all(this.writes)}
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
      if(this.failed || this.writes.size || this.memoWrite)return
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
      this.freshNight=window.id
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
    advanceNight(n,t,reducedMotion(this.settings))
    if(n.phase!==phase){
      this.world!.visibility(this.hidden || n.phase!=='active')
      this.onTransition?.()
      if(n.phase==='ending')this.onFadeAudio?.(n.duration)
      this.save()
      if(n.phase==='complete'){this.record=undefined;this.world=undefined;this.capture=undefined}
      this.onChange();return
    }
    const visitor=!this.hidden && n.phase==='active' && this.world!.poll()
    if(visitor){
      if(visitor.friend){this.notice=visitor.friend.name+' · 다시 찾아왔어요.';this.noticeUntil=t+4000}
      this.save();this.onChange()
    }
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
