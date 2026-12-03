import { useEffect, useRef, useState } from 'react'
import { createField } from '../scene/field/createField'
import './field.css'
import { SheepControls } from './SheepControls'

export function FieldLab() {
  const populationMode = new URLSearchParams(location.search).has('sheep')
  const [expanded,setExpanded] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const field = useRef<Awaited<ReturnType<typeof createField>> | null>(null)
  const [minimum,setMinimum] = useState(false)
  const [systemMinimum,setSystemMinimum] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [status,setStatus] = useState('들판을 여는 중')
  const minimal = useRef(minimum || systemMinimum)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => setSystemMinimum(media.matches)
    media.addEventListener('change',changed)
    return () => media.removeEventListener('change',changed)
  }, [])
  useEffect(() => {
    minimal.current = minimum || systemMinimum
    field.current?.repaint()
  }, [minimum,systemMinimum])
  useEffect(() => {
    let active = true
    const target = host.current!
    createField(target, () => minimal.current,populationMode).then(scene => {
      if (!active) { scene.destroy(); return }
      field.current = scene
      target.append(scene.canvas)
      setStatus('')
    }).catch((e: unknown) => {
      if (active) {
        console.error(e)
        setStatus('들판을 열지 못했어요. 그래픽 가속 설정을 확인한 뒤 새로고침해 주세요.')
      }
    })
    return () => { active = false; field.current?.destroy(); field.current = null }
  }, [populationMode])
  return <main className="field-lab" aria-label="밤 들판 검증">
    <div className="field-viewport" ref={host} />
    {status && <p role="status">{status}</p>}
    <details className="field-tools" onToggle={e=>setExpanded(e.currentTarget.open)}><summary>{populationMode ? '양 개체 점검' : '들판 점검'}</summary>
      <p>들판을 드래그하거나, 들판에 초점을 두고 방향키로 이동하세요.</p>
      <label><input type="checkbox" checked={minimum || systemMinimum} disabled={systemMinimum}
        onChange={e => setMinimum(e.target.checked)} /> 모션 최소화{systemMinimum && ' · 시스템 설정'}</label>
      <button disabled={minimum || systemMinimum || !!status} onClick={() => field.current?.previewMeteor()}>별똥별 미리보기</button>
      {expanded && field.current?.flock && <SheepControls flock={field.current.flock}/>}
    </details>
  </main>
}
