import {useState} from 'react'
import {defaults,idleChoices,validSettings,type Settings} from '../../core/night/session'
import {intervals,type Interval} from '../../core/sheep/population'

function Minutes<T extends number>({label,values,current,change,disabled=false}:{label:string;values:readonly T[];current:T;change:(v:T)=>void;disabled?:boolean}){
  return <fieldset className="minute-options" disabled={disabled}><legend>{label}</legend><div>
    {values.map(v=><label key={v}><input type="radio" name={label} value={v} checked={current===v} onChange={()=>change(v)}/><span>{v}분</span></label>)}
  </div></fieldset>
}

export function SettingsForm({initial=defaults,submit,auto=false}:{initial?:Settings;submit:(s:Settings)=>void;auto?:boolean}){
  const [s,update]=useState({...initial})
  function set(next:Settings){update(next);if(auto&&validSettings(next))submit(next)}
  return <form className="sleep-form" onSubmit={e=>{e.preventDefault();if(validSettings(s))submit(s)}}>
    <label>밤 시작 <input type="time" required value={s.start} onChange={e=>set({...s,start:e.target.value})}/></label>
    <label>밤 종료 <input type="time" required value={s.end} onChange={e=>set({...s,end:e.target.value})}/></label>
    {auto?<Minutes label="양 등장 간격" values={intervals} current={s.interval} change={v=>set({...s,interval:v})}/>:<label>양 등장 간격 <select value={s.interval} onChange={e=>set({...s,interval:Number(e.target.value) as Interval})}>
      {intervals.map(v=><option value={v} key={v}>{v}분</option>)}</select></label>}
    <label>무응답 확인<input type="checkbox" checked={s.idle} onChange={e=>set({...s,idle:e.target.checked})}/></label>
    {auto?<Minutes label="확인까지 대기 시간" values={idleChoices} current={s.idleMinutes} disabled={!s.idle} change={v=>set({...s,idleMinutes:v})}/>:<label>확인까지 <select disabled={!s.idle} value={s.idleMinutes} onChange={e=>set({...s,idleMinutes:Number(e.target.value)})}>
      {idleChoices.map(v=><option value={v} key={v}>{v}분</option>)}</select></label>}
    {s.start===s.end && <p role="alert">시작과 종료 시각을 다르게 선택해 주세요.</p>}
    {(!s.start||!s.end) && <p role="alert">시작과 종료 시각을 입력해 주세요.</p>}
    {!auto && <button disabled={!validSettings(s)}>저장</button>}
  </form>
}
