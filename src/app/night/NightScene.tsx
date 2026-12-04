import {useEffect,useRef,useState} from 'react'
import {createField} from '../../scene/field/createField'
import type {NightController} from '../../core/night/controller'
import {endingText} from '../../core/night/session'
import {countWords} from '../../core/sheep/effects'
import {Dialog} from './Dialog'
import {MemoDialog} from './MemoDialog'
import '../field.css'

export function NightScene({controller:c}:{controller:NightController}){
  const host=useRef<HTMLDivElement>(null)
  const field=useRef<Awaited<ReturnType<typeof createField>>|null>(null)
  const [dialog,setDialog]=useState<'list'|'name'|'memo'|null>(null)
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
    field.current?.counted(target,sheep.x,sheep.y,world.counted)
    say(countWords(world.counted));close()
  }
  useEffect(()=>{
    let mounted=true
    const target=host.current!
    const transition=()=>{field.current?.cancel();close()}
    c.onTransition=transition
    createField(target,()=>matchMedia('(prefers-reduced-motion: reduce)').matches,true,{
      now:c.now,record:n,world,enabled:()=>active()&&!modal.current,name:nameSheep,hold:count,openMemo,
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
    {active() && <button className="memo-entry" aria-label="메모 작성" title="메모 작성" onClick={()=>openMemo('new')}>✎</button>}
    {active() && dialog==='memo' && <MemoDialog c={c} initial={memoId} close={close} bounds={()=>field.current?.skyBounds()}/>}
    {failure && <p role="alert">들판을 열 수 없어요. 그래픽 가속을 확인하고 새로고침해 주세요.</p>}
    {n.phase==='active' && <button className="night-list" disabled={!ready} onClick={()=>{field.current?.cancel();modal.current=true;setDialog('list')}}>양 선택</button>}
    <span className="sr-only" aria-live="polite">{message}</span>
    {(n.ending||c.notice) && <aside className="night-message" role="status">{n.ending?endingText[n.ending]:c.notice}</aside>}
    {n.phase==='check' && <Dialog title="잠이 드셨나요?"><button autoFocus onClick={()=>c.resume()}>아니요, 아직 깨어 있어요.</button></Dialog>}
    {active() && dialog==='list' && <Dialog title="함께 있는 양" close={close}>
      {world.animals.size===0 && <p>지금 들판에 있는 양이 없어요.</p>}
      {[...world.animals.values()].map((s,i)=><div className="sheep-row" key={s.id}>
        <span>{s.friend?.name || '양'} · {i+1}</span>
        <button onClick={()=>{
          const scene=field.current
          close();scene?.flock?.focus(s.id);scene?.repaint();scene?.flock?.react(s.id)
          say('선택한 양과 교감했어요.')
        }}>교감</button>
        <button onClick={()=>nameSheep(s.id)}>이름</button><button onClick={()=>count(s.id)}>세기</button></div>)}
    </Dialog>}
    {active() && dialog==='name' && <Dialog title="양의 이름" close={close}>
      <form onSubmit={async e=>{e.preventDefault();if(c.rename(id,name)){await c.flush();close()}}}>
        <label>이름 <input value={name} autoFocus onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
        <p>1~24자로 입력해 주세요.</p><button type="button" onClick={close}>취소</button>
        <button disabled={!name.trim() || [...name.trim()].length>24}>저장</button>
      </form></Dialog>}
  </div>
}
