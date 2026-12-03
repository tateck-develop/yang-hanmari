import { useEffect, useState } from 'react'
import { intervals, personalities, type Interval, type Personality } from '../core/sheep/population'
import type { createFlock } from '../scene/field/flock'

export function SheepControls({flock}:{flock:ReturnType<typeof createFlock>}) {
  const [summary,setSummary]=useState(()=>flock.summary())
  const [nature,setNature]=useState<Personality>('호기심')
  const [load,setLoad]=useState('10')
  const [seed,setSeed]=useState('')
  useEffect(()=>{
    const timer=window.setInterval(()=>setSummary(flock.summary()),500)
    return ()=>clearInterval(timer)
  },[flock])
  function run(fn:()=>void) {fn();setSummary(flock.summary())}
  return <section className="sheep-controls" aria-label="개체 검증">
    <output>찾아온 양 {summary.total} · 함께 있는 양 {summary.current} · 센 양 {summary.counted}</output>
    <label>등장 간격 <select value={summary.interval} onChange={e=>run(()=>flock.reset(Number(e.target.value) as Interval))}>
      {intervals.map(v=><option key={v} value={v}>{v}분</option>)}</select></label>
    <small>간격을 바꾸면 9시간 검증을 처음부터 시작합니다.</small>
    <button onClick={()=>run(flock.advance)}>한 간격 진행</button>
    <label>성격 <select aria-label="성격" value={nature} onChange={e=>setNature(e.target.value as Personality)}>
      {personalities.map(v=><option key={v}>{v}</option>)}</select></label>
    <label>외형 seed <input type="number" min="0" max="4294967295" placeholder="무작위" value={seed}
      onChange={e=>setSeed(e.target.value)}/></label>
    <button disabled={seed!=='' && (!Number.isInteger(Number(seed)) || Number(seed)<0 || Number(seed)>4294967295)}
      onClick={()=>run(()=>flock.add(nature,seed==='' ? undefined : Number(seed)))}>선택한 성격의 양 보기</button>
    <button onClick={()=>run(flock.fixture)}>구름 재방문 검증</button>
    <button onClick={()=>run(flock.count)}>센 개체 제거 검증</button>
    <small>개체 · 성격 · 외형 seed · 행동 (재방문 시 이름·만남 횟수)</small>
    <output>{summary.detail}</output>
    <label>부하 개체 수 <input id="load-count" type="number" min="1" max="540" value={load}
      onChange={e=>setLoad(e.target.value)}/></label>
    <button disabled={!Number.isInteger(Number(load)) || Number(load)<1 || Number(load)>540}
      onClick={()=>run(()=>flock.load(Number(load)))}>부하 적용</button>
    <small>부하 적용은 1분 간격의 새 검증을 시작합니다. 화면 내 {summary.visible}마리.</small>
  </section>
}
