import { useEffect, useRef, useState } from 'react'
import { createRenderProbe } from '../scene/renderProbe'

export function App() {
  const host = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState('렌더러 준비 중')

  useEffect(() => {
    const container = host.current!
    let active = true
    let dispose: (() => void) | undefined

    createRenderProbe(container).then((probe) => {
      if (!active) {
        probe.destroy()
        return
      }
      container.append(probe.canvas)
      dispose = probe.destroy
      setStatus('렌더링 완료')
    }).catch((error: unknown) => {
      if (active) {
        console.error(error)
        setStatus('렌더링 실패 · 브라우저의 그래픽 가속 설정을 확인해 주세요.')
      }
    })

    return () => {
      active = false
      dispose?.()
    }
  }, [])

  return (
    <main>
      <h1>PixiJS 렌더링 점검</h1>
      <div ref={host} className="probe" role="img" aria-label="렌더링 점검용 색상 견본" />
      <p role="status">{status}</p>
    </main>
  )
}
