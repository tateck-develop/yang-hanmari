import type { FieldCamera } from './world'

export function fieldInput(canvas: HTMLCanvasElement, camera: FieldCamera, repaint: () => void) {
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const pointers = new Set<number>()
  let last: { x: number; y: number } | undefined
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    pointers.add(e.pointerId)
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    last = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : undefined
  }, options)
  canvas.addEventListener('pointermove', e => {
    if (!last || !pointers.has(e.pointerId)) return
    camera.pan(last.x - e.clientX, last.y - e.clientY)
    last = { x: e.clientX, y: e.clientY }
    repaint()
  }, options)
  const release = (e: PointerEvent) => {
    if (pointers.delete(e.pointerId)) last = undefined
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(event, release, options)
  }
  const directions: Record<string, [number,number]> = {
    ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1],
  }
  canvas.addEventListener('keydown', e => {
    const step = directions[e.key]
    if (!step) return
    e.preventDefault()
    camera.pan(step[0] * 48, step[1] * 48)
    repaint()
  }, options)
  return () => listeners.abort()
}
