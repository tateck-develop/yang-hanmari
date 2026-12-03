import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { createSheepMotion, poses, type Pose } from '../scene/sheepMotion'
import './motion.css'

const effects = ['솜구름 클러스터', '드리미 스파클', '구름 꼬리 트레일'] as const
function particles(kind: number) {
  const total = matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : kind === 1 ? 14 : 8
  return Array.from({ length: total }, (_, i) => {
    const angle = Math.PI * 2 * i / total + Math.random() * 0.4
    const distance = 25 + Math.random() * 75
    return {
      spark: kind === 1 && i % 2 === 1,
      style: {
        left: (Math.random() - 0.5) * 20, top: (Math.random() - 0.5) * 15,
        '--s': (16 + Math.random() * 32) + 'px',
        '--dx': (kind === 2 ? 30 + i * 9 : Math.cos(angle) * distance) + 'px',
        '--dy': (kind === 2 ? -20 - i * 8 : Math.sin(angle) * distance - 25) + 'px',
        animationDelay: i * 0.035 + 's',
      } as CSSProperties,
    }
  })
}

export function MotionLab() {
  const host = useRef<HTMLSpanElement>(null)
  const rig = useRef<Awaited<ReturnType<typeof createSheepMotion>> | null>(null)
  const timer = useRef(0)
  const hold = useRef(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [pose, setPose] = useState<Pose>('idle')
  const [burst, setBurst] = useState<ReturnType<typeof particles> | null>(null)
  const [status, setStatus] = useState('준비 중')
  useEffect(() => {
    let active = true
    const node = host.current!
    createSheepMotion().then(scene => {
      if (!active) { scene.destroy(); return }
      rig.current = scene
      node.append(scene.canvas)
      setReady(true)
      setStatus(poses.idle)
    }).catch(e => {
      if (active) { console.error(e); setError(true); setStatus('렌더링 실패') }
    })
    return () => {
      active = false
      clearTimeout(timer.current)
      clearTimeout(hold.current)
      rig.current?.destroy()
      rig.current = null
    }
  }, [])
  function restore() {
    clearTimeout(timer.current)
    rig.current?.setVisible(true)
    setBurst(null)
  }
  function choose(value: Pose) {
    restore()
    rig.current?.setPose(value)
    setPose(value)
    setStatus(poses[value])
  }
  function playEffect(index?: number) {
    if (!rig.current) return
    const roll = Math.random()
    const kind = index ?? (roll < 0.5 ? 0 : roll < 0.8 ? 1 : 2)
    clearTimeout(timer.current)
    rig.current.setVisible(false)
    setBurst(particles(kind))
    setStatus(effects[kind])
    timer.current = window.setTimeout(() => { restore(); setStatus(poses[pose]) }, 2600)
  }
  function blink() {
    restore()
    if (pose === 'sleep') choose('idle')
    rig.current?.blink()
  }
  function cancelHold() {
    clearTimeout(hold.current)
    start.current = null
  }
  function pointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { x: e.clientX, y: e.clientY }
    hold.current = window.setTimeout(() => { cancelHold(); playEffect() }, 800)
  }

  return <main className="motion-lab">
    <header><p>양 한마리</p><h1>캐릭터 모션 검증</h1></header>
    <div className="lab-layout">
      <section className="stage-wrap" aria-label="양 미리보기">
        <div className="stage">
          <span className="stage-status" role="status">{status}</span>
          <button className="actor" disabled={!ready} aria-label="양 눈 깜빡이기" onPointerDown={pointerDown}
            onPointerMove={e => {
              const point = start.current
              if (point && Math.hypot(e.clientX - point.x, e.clientY - point.y) > 12) cancelHold()
            }}
            onPointerUp={() => { if (start.current) blink(); cancelHold() }}
            onPointerCancel={cancelHold} onLostPointerCapture={cancelHold}
            onContextMenu={e => e.preventDefault()} onClick={e => { if (!e.detail) blink() }}>
            <span ref={host} className="actor-canvas" />
          </button>
          {burst && <div className="burst" key={String(burst[0].style.left)} aria-hidden="true">
            {burst.map((p,i) => <i className={p.spark ? 'spark' : 'puff'} style={p.style} key={i} />)}
            <span className="count-word">양 한마리</span>
          </div>}
        </div>
        <p className="caption">{error ? '그래픽 가속 설정을 확인하고 새로고침해 주세요.' : '양을 짧게 누르면 눈을 깜빡이고, 길게 누르면 세기 효과가 나타납니다.'}</p>
      </section>
      <div className="controls">
        <fieldset disabled={!ready}><legend>자세와 움직임</legend>
          {Object.entries(poses).map(([key,label]) => <button key={key} aria-pressed={key === pose}
            onClick={() => choose(key as Pose)}>{label}</button>)}
          <button onClick={blink}>눈 깜빡이기</button>
        </fieldset>
        <fieldset disabled={!ready}><legend>양 세기 효과</legend>
          {effects.map((name,i) => <button key={name} onClick={() => playEffect(i)}>{name}</button>)}
          <button onClick={() => playEffect()}>무작위 재생</button>
        </fieldset>
      </div>
    </div>
  </main>
}
