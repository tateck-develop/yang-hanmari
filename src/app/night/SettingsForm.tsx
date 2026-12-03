import {useState} from 'react'
import {defaults,idleChoices,validSettings,type Settings} from '../../core/night/session'
import {intervals,type Interval} from '../../core/sheep/population'

export function SettingsForm({initial=defaults,submit}:{initial?:Settings;submit:(s:Settings)=>void}){
  const [s,set]=useState({...initial})
  return <form className="sleep-form" onSubmit={e=>{e.preventDefault();if(validSettings(s))submit(s)}}>
    <label>밤 시작 <input type="time" required value={s.start} onChange={e=>set({...s,start:e.target.value})}/></label>
    <label>밤 종료 <input type="time" required value={s.end} onChange={e=>set({...s,end:e.target.value})}/></label>
    <label>양 등장 간격 <select value={s.interval} onChange={e=>set({...s,interval:Number(e.target.value) as Interval})}>
      {intervals.map(v=><option value={v} key={v}>{v}분</option>)}</select></label>
    <label><input type="checkbox" checked={s.idle} onChange={e=>set({...s,idle:e.target.checked})}/>무응답 확인</label>
    <label>확인까지 <select disabled={!s.idle} value={s.idleMinutes} onChange={e=>set({...s,idleMinutes:Number(e.target.value)})}>
      {idleChoices.map(v=><option value={v} key={v}>{v}분</option>)}</select></label>
    {s.start===s.end && <p role="alert">시작과 종료 시각을 다르게 선택해 주세요.</p>}
    <button disabled={!validSettings(s)}>저장</button>
  </form>
}
