import {useState} from 'react'
import type {NightController} from '../../core/night/controller'
import type {SkyBounds} from '../../core/night/memo'
import {Dialog} from './Dialog'

export function MemoTime({at}:{at:number}){
  return <time dateTime={new Date(at).toISOString()}>{new Date(at).toLocaleString('ko-KR',{dateStyle:'medium',timeStyle:'short'})}</time>
}

export function MemoDialog({c,initial,close,bounds}:{c:NightController;initial:string;close:()=>void;bounds:()=>SkyBounds|undefined}){
  const [id,select]=useState(initial)
  const [mode,show]=useState<'write'|'read'|'list'|'confirm'>(initial==='new'?'write':'read')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const [,render]=useState(0)
  const n=c.record!,memo=c.memos.get(id)
  const value=n.drafts?.[id]??memo?.text??''
  const finish=()=>{if(!busy)close()}
  async function commit(action:'save'|'delete'){
    if(busy)return
    setBusy(true);setError('')
    if(await c.changeMemo(id,action,bounds())){close();return}
    setBusy(false);setError('저장하지 못했어요. 내용을 확인한 뒤 다시 시도해 주세요.')
  }
  const title=mode==='list'?'오늘 밤의 메모':mode==='confirm'?'메모를 삭제할까요?':mode==='read'?'별에 담긴 메모':memo?'메모 수정':'메모 작성'
  return <Dialog key={mode} title={title} close={finish}>
    {mode==='write' && <form onSubmit={e=>{e.preventDefault();void commit('save')}}>
      <textarea aria-label="메모 내용" placeholder="지금 떠오르는 생각을 남겨보세요…" value={value} disabled={busy}
        onChange={e=>{c.draft(id,e.target.value);render(v=>v+1)}}/>
      <div className="memo-actions"><button type="button" disabled={busy} onClick={()=>{c.draft(id,undefined);close()}}>취소</button>
        <button disabled={busy||!value.trim()}>{memo?'수정 저장':'등록'}</button></div>
      <button type="button" disabled={busy} className="memo-secondary" onClick={()=>show('list')}>메모 목록</button>
    </form>}
    {mode==='list' && <>
      {!n.memoIds.length && <p>아직 남긴 메모가 없어요.</p>}
      <ul className="memo-list">{[...n.memoIds].reverse().map(key=>{
        const item=c.memos.get(key)
        return item && <li key={key}><button onClick={()=>{select(key);show('read')}}>
          <MemoTime at={item.createdAt}/><span>{item.text}</span></button></li>
      })}</ul>
      <button onClick={()=>{select('new');show('write')}}>메모 작성</button>
    </>}
    {mode==='read' && memo && <><MemoTime at={memo.createdAt}/><p className="memo-text">{memo.text}</p>
      <div className="memo-actions"><button onClick={()=>show('write')}>수정</button><button onClick={()=>show('confirm')}>삭제</button>
      <button onClick={()=>show('list')}>메모 목록</button></div></>}
    {mode==='confirm' && <><p>이 메모와 연결된 별이 함께 사라져요.</p>
      <button disabled={busy} onClick={()=>{setError('');show('read')}}>취소</button>
      <button disabled={busy} onClick={()=>void commit('delete')}>삭제 확인</button></>}
    {(error||c.error) && <p role="alert">{error||c.error}</p>}
    {c.error && <button onClick={()=>c.retry()}>초안 저장 재시도</button>}
  </Dialog>
}
