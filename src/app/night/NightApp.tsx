import {useEffect,useReducer,useRef,useState} from 'react'
import {NightController} from '../../core/night/controller'
import {defaults,endingText,grace,readSettings,type Settings} from '../../core/night/session'
import {nightAudio,soundLabels,type Sound} from '../../core/night/audio'
import {Preferences} from './Preferences'
import {openNightStore} from '../../storage/nightStore'
import {NightScene} from './NightScene'
import {MemoTime} from './MemoDialog'
import {SettingsForm} from './SettingsForm'
import './night.css'

const lab=new URLSearchParams(location.search).has('night')
const namespace=lab?'SheepDiaryEFValidation':'SheepDiaryDB'
const key=lab?'sheep.validation.settings.v1':'sheep.settings.v1'
function offset(){
  if(!lab)return 0
  const stored=sessionStorage.getItem('sheep.validation.clock')
  if(stored!==null && Number.isFinite(Number(stored)))return Number(stored)
  const start=new Date();start.setHours(22,0,1,0)
  const value=+start-Date.now()
  sessionStorage.setItem('sheep.validation.clock',String(value))
  return value
}

export function NightApp(){
  const [controller,setController]=useState<NightController>()
  const [settings,setSettings]=useState<Settings>()
  const [initial,setInitial]=useState(false),[error,setError]=useState('')
  const [edit,setEdit]=useState(false)
  const [,refresh]=useReducer((n:number)=>n+1,0)
  const delta=useRef(0), pending=useRef(0)
  const audio=useRef<ReturnType<typeof nightAudio>|null>(null)
  const [soundError,setSoundError]=useState('')
  const [settingsError,setSettingsError]=useState('')
  useEffect(()=>{
    if(!controller)return
    audio.current=nightAudio(controller,setSoundError)
    return ()=>{audio.current?.dispose();audio.current=null}
  },[controller])
  useEffect(()=>{audio.current?.sync()})
  useEffect(()=>{
    try{
      delta.current=offset()
      const value=localStorage.getItem(key)
      if(value){let parsed:unknown;try{parsed=JSON.parse(value)}catch{parsed={}}setSettings(readSettings(parsed))}
      else if(lab)setSettings({...defaults})
      else setInitial(true)
    }catch(e){setError(String(e));setInitial(true)}
  },[])
  const configured=!!settings
  useEffect(()=>{
    if(!configured || !settings)return
    let disposed=false,unlock:()=>void=()=>{},engine:NightController|undefined
    const held=new Promise<void>(resolve=>{unlock=resolve})
    const abort=new AbortController()
    async function start(){
      if(!navigator.locks)throw Error('이 브라우저에서 안전하게 기록을 열 수 없어요.')
      await navigator.locks.request(namespace+'-writer',{ifAvailable:true},async lock=>{
        if(disposed)return
        if(!lock)throw Error('다른 탭에서 들판이 열려 있어요. 그 탭을 닫고 다시 열어 주세요.')
        const store=await openNightStore(namespace)
        try{
          if(disposed)return
          engine=new NightController(store,settings!,()=>Date.now()+delta.current)
          await engine.open()
          if(disposed)return
          engine.onChange=refresh
          engine.visibility(document.hidden)
          const c=engine
          const activity=(event:Event)=>{
            if(event.target instanceof Element && event.target.closest('[data-clock]'))return
            if(event instanceof PointerEvent && event.type==='pointermove' && !event.buttons)return
            c.activity()
          }
          const opts={capture:true,signal:abort.signal}
          for(const type of ['pointerdown','pointermove','keydown','input'])document.addEventListener(type,activity,opts)
          document.addEventListener('visibilitychange',()=>c.visibility(document.hidden),opts)
          window.addEventListener('pagehide',()=>c.visibility(true),opts)
          window.addEventListener('pageshow',()=>c.visibility(document.hidden),opts)
          const timer=setInterval(()=>{if(!document.hidden)c.tick()},250)
          setController(c)
          try{await held}finally{clearInterval(timer);c.save();await c.flush()}
        }finally{store.close()}
      })
    }
    start().catch(e=>{if(!disposed)setError(String(e))})
    return ()=>{disposed=true;abort.abort();clearTimeout(pending.current);if(engine)engine.onChange=()=>{};unlock()}
  },[configured])
  function saveSettings(s:Settings){
    try{localStorage.setItem(key,JSON.stringify(s));setSettings(s);setInitial(false);setError('');setSoundError('');setSettingsError('')
      if(controller){controller.settings=s;controller.tick()}
    }catch{setSettingsError('설정을 저장할 수 없어요. 브라우저 저장 공간을 확인해 주세요.')}
  }
  if(initial)return <main className="night-day"><h1>나의 수면 시간</h1>{(settingsError||error) && <p role="alert">{settingsError||error}</p>}<SettingsForm submit={saveSettings}/></main>
  if(error || !controller)return <main className="night-day"><p role="status">{error || '밤의 기록을 여는 중…'}</p>
    {error && <button onClick={()=>location.reload()}>다시 열기</button>}</main>
  const c=controller,n=c.record
  function jump(to:number){
    if(!lab)return
    delta.current=to-Date.now()
    sessionStorage.setItem('sheep.validation.clock',String(delta.current))
    c.tick();refresh()
  }
  function reviewQuiet(){
    if(!n)return
    jump(n.lastActivity+n.settings.idleMinutes*60000+1)
    clearTimeout(pending.current)
    pending.current=window.setTimeout(()=>{if(n.phase==='check')jump(n.lastActivity+n.settings.idleMinutes*60000+grace+1)},2500)
  }
  const records=[...c.records.values()].sort((a,b)=>b.start-a.start)
  const archive=<>
      {!records.length && <p>보관된 밤이 아직 없어요.</p>}
      {records.map(r=><article key={r.id}><h2>{r.id}</h2><p>{r.ending==='quiet'?'고요해진 밤':'아침이 찾아온 밤'}</p>
        {r.ending && <p>{endingText[r.ending]}</p>}
        <p>찾아온 양 {r.population.seen.length} · 함께 있는 양 {r.population.animals.length} · 세어 본 양 {r.population.counted.length}</p>
        <details><summary>메모 {r.memoIds.length}개 · 별 {r.stars.length}개</summary>{r.memoIds.map(id=>{
          const m=c.memos.get(id),star=r.stars.find(s=>s.memoId===id)
          return m && <section key={id}><MemoTime at={m.createdAt}/><p className="memo-text">{m.text}</p>
            {star && <small>별 위치 ({Math.round(star.x)}, {Math.round(star.y)})</small>}</section>
        })}</details>
        {[...r.population.animals,...r.population.counted.map(v=>v.sheep)].filter(s=>s.friend).map(s=><span key={s.id}>{s.friend!.name} </span>)}
      </article>)}</>
  return <div className="night-app" data-minimal={!!settings?.minimal}>
    {n?<NightScene key={n.id} controller={c} archive={archive} save={saveSettings} play={key=>void audio.current?.play(key)}/>:<main className="night-day"><h1>지난밤의 기록</h1>
      {lab && <button data-clock="" onClick={()=>jump(c.nextReviewNight())}>다음 밤으로 이동</button>}
      {archive}<button onClick={()=>setEdit(true)}>환경 설정</button>
      {edit && <Preferences settings={c.settings} save={saveSettings} close={()=>setEdit(false)}/>}</main>}
    {lab && <details className="night-tools" data-clock=""><summary>밤 검증</summary>
      <p>{new Date(c.now()).toLocaleString()} · {n?.phase??'day'}</p>
      {n && <><p>찾아온 양 {c.world?.total} · 함께 있는 양 {c.world?.animals.size} · 센 양 {c.world?.counted}</p>
        <button disabled={n.phase!=='active'} onClick={()=>jump(c.now()+n.settings.interval*60000)}>한 간격 진행</button>
        <button disabled={n.phase!=='active'||!n.settings.idle} onClick={reviewQuiet}>무응답 → 고요한 밤</button>
        <button onClick={()=>jump(n.end)}>아침 경계로 이동</button></>}
      {n?.phase==='active' && <details><summary>소리 미리 듣기</summary>
        <button aria-pressed={c.settings.bgm} onClick={()=>saveSettings({...c.settings,bgm:!c.settings.bgm})}>배경음 {c.settings.bgm?'끄기':'켜기'}</button>
        {(Object.keys(soundLabels) as Sound[]).map(k=><button key={k} disabled={!c.settings.sfx||!c.settings.sfxVolume} onClick={()=>void audio.current?.play(k)}>{soundLabels[k]}</button>)}</details>}
      <p>보관된 밤 {records.length}개</p>
    </details>}
    {c.error && <div role="alert" className="night-error">{c.error}<button onClick={()=>c.retry()}>저장 재시도</button></div>}
    {soundError && <p role="status" className="night-error">{soundError}</p>}
    {settingsError && <p role="alert" className="night-error">{settingsError}</p>}
  </div>
}
