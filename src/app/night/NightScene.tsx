import {useEffect,useRef,useState,type ReactNode} from 'react'
import {createField} from '../../scene/field/createField'
import type {NightController} from '../../core/night/controller'
import {endingText,reducedMotion,type Settings} from '../../core/night/session'
import type {Sound} from '../../core/night/audio'
import {NightIcon} from './NightIcon'
import {Preferences} from './Preferences'
import logo from '../../assets/brand/night-title.png'
import {countWords} from '../../core/sheep/effects'
import {Dialog} from './Dialog'
import {MemoDialog} from './MemoDialog'
import '../field.css'

function NightMessage({text}:{text:string}){
  const [last,setLast]=useState(text)
  useEffect(()=>{
    if(text){setLast(text);return}
    const timer=setTimeout(()=>setLast(''),320)
    return ()=>clearTimeout(timer)
  },[text])
  return (text||last)?<aside className="night-message" data-leaving={!text} role="status">{text||last}</aside>:null
}

export function NightScene({controller:c,archive,save,play}:{controller:NightController;archive:ReactNode;save:(s:Settings)=>void;play:(s:Sound)=>void}){
  const host=useRef<HTMLDivElement>(null)
  const field=useRef<Awaited<ReturnType<typeof createField>>|null>(null)
  const [dialog,setDialog]=useState<'list'|'name'|'memo'|'archive'|'settings'|null>(null)
  const [title,setTitle]=useState(c.freshNight===c.record?.id)
  const [memoId,setMemoId]=useState('new')
  const memoOpener=useRef<HTMLElement|null>(null)
  const modal=useRef(false)
  const [id,select]=useState(''),[name,setName]=useState(''),[message,say]=useState('')
  const [failure,setFailure]=useState(false)
  const [ready,setReady]=useState(false)
  const n=c.record!, world=c.world!
  const active=()=>c.record===n && n.phase==='active'
  function close(){
    modal.current=false;setDialog(null);field.current?.cancel()
    const opener=memoOpener.current
    memoOpener.current=null
    if(opener)requestAnimationFrame(()=>{if(active()&&!modal.current&&opener.isConnected)opener.focus({preventScroll:true})})
  }
  function openMemo(key:string){
    if(!active() || (key!=='new' && !n.memoIds.includes(key)))return
    memoOpener.current=document.activeElement instanceof HTMLElement?document.activeElement:null
    field.current?.cancel();modal.current=true;setMemoId(key);setDialog('memo')
    if(key!=='new')c.onMemoEvent?.('opened',key)
  }
  function nameSheep(target:string){
    const sheep=world.animals.get(target)
    if(!active()||!sheep)return
    field.current?.cancel()
    modal.current=true;select(target);setName(sheep.friend?.name??'');setDialog('name')
  }
  function count(target:string){
    const sheep=world.animals.get(target)
    if(!sheep || !active() || !c.count(target))return
    const kind=field.current?.counted(target,sheep.x,sheep.y,world.counted)
    if(kind!==undefined)void c.flush().then(()=>{if(!c.error)play((['puff','sparkle','trail'] as const)[kind])})
    say(countWords(world.counted));close()
  }
  useEffect(()=>{
    let mounted=true
    const target=host.current!
    const transition=()=>{setTitle(false);c.freshNight='';field.current?.cancel();close()}
    c.onTransition=transition
    createField(target,()=>reducedMotion(c.settings),true,{
      now:c.now,record:n,world,enabled:()=>active()&&!modal.current,name:nameSheep,hold:count,openMemo,
      meteors:()=>c.settings.meteors,greet:()=>play('touch'),
    }).then(scene=>{
      if(!mounted){scene.destroy();return}
      field.current=scene;c.capture=scene.snapshot;target.append(scene.canvas);setReady(true)
    }).catch(e=>{if(mounted){console.error(e);setFailure(true)}})
    return ()=>{
      mounted=false;c.onTransition=undefined;c.capture=undefined;field.current?.destroy();field.current=null
    }
  },[c,n.id])
  const suspended=n.phase==='suspended'
  return <div className="field-lab" onPointerDown={()=>{if(suspended)c.resume()}}
    onKeyDown={()=>{if(suspended)c.resume()}} tabIndex={suspended?0:undefined}>
    <div className="field-viewport" ref={host}/>
    {title&&ready&&active()&&<img className="night-title" src={logo} alt="양 한마리 · 잠들지 못한 밤을 위한 작은 공간" onAnimationEnd={()=>{setTitle(false);c.freshNight=''}}/>}
    {active() && <nav className="night-menu" aria-label="밤 메뉴">
      <button aria-label="메모 작성" title="메모 작성" onClick={()=>openMemo('new')}><NightIcon name="memo"/></button>
      <button aria-label="지난밤의 기록" title="지난밤의 기록" onClick={()=>{field.current?.cancel();modal.current=true;setDialog('archive')}}><NightIcon name="album"/></button>
      <button aria-label="배경음" title={c.settings.bgm?'배경음 끄기':'배경음 켜기'} aria-pressed={c.settings.bgm} onClick={()=>save({...c.settings,bgm:!c.settings.bgm})}><NightIcon name="sound"/></button>
      <button aria-label="환경 설정" title="환경 설정" onClick={()=>{field.current?.cancel();modal.current=true;setDialog('settings')}}><NightIcon name="settings"/></button>
    </nav>}
    {active() && dialog==='settings' && <Preferences settings={c.settings} save={save} close={close}/>}
    {active() && dialog==='archive' && <Dialog title="지난밤의 기록" close={close}>{archive}</Dialog>}
    {active() && dialog==='memo' && <MemoDialog c={c} initial={memoId} close={close} bounds={()=>field.current?.skyBounds()}/>}
    {failure && <p role="alert">들판을 열 수 없어요. 그래픽 가속을 확인하고 새로고침해 주세요.</p>}
    {n.phase==='active' && <button className="night-list" disabled={!ready} onClick={()=>{field.current?.cancel();modal.current=true;setDialog('list')}}>양 선택</button>}
    <span className="sr-only" aria-live="polite">{message}</span>
    <NightMessage text={n.ending?endingText[n.ending]:c.notice}/>
    {n.phase==='check' && <Dialog title="잠이 드셨나요?"><button autoFocus onClick={()=>c.resume()}>아니요, 아직 깨어 있어요.</button></Dialog>}
    {active() && dialog==='list' && <Dialog title="함께 있는 양" close={close}>
      {world.animals.size===0 && <p>지금 들판에 있는 양이 없어요.</p>}
      {[...world.animals.values()].map((s,i)=><div className="sheep-row" key={s.id}>
        <span>{s.friend?.name || '양'} · {i+1}</span>
        <button onClick={()=>{
          const scene=field.current
          close();scene?.flock?.focus(s.id);scene?.repaint();scene?.flock?.react(s.id,reducedMotion(c.settings))
          play('touch');say('선택한 양과 교감했어요.')
        }}>교감</button>
        <button onClick={()=>nameSheep(s.id)}>이름</button><button onClick={()=>count(s.id)}>세기</button></div>)}
    </Dialog>}
    {active() && dialog==='name' && <Dialog title="양의 이름" close={close}>
      <form onSubmit={async e=>{e.preventDefault();if(c.rename(id,name)){await c.flush();if(!c.error)play('name');close()}}}>
        <label>이름 <input value={name} autoFocus onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
        <p>1~24자로 입력해 주세요.</p><button type="button" onClick={close}>취소</button>
        <button disabled={!name.trim() || [...name.trim()].length>24}>저장</button>
      </form></Dialog>}
  </div>
}
