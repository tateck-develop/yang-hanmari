import type { FieldCamera } from './world'

export interface Gestures {
  enabled(): boolean
  pick(x:number,y:number): string | undefined
  tap(id:string): void
  name(id:string): void
  tapOnly?(id:string):boolean
  hold(id:string): void
}
export function fieldInput(canvas: HTMLCanvasElement, camera: FieldCamera, repaint: () => void, actions?:Gestures) {
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const pointers = new Set<number>()
  let last: { x: number; y: number } | undefined
  let target:string | undefined, timer=0, consumed=false, dragging=false
  let previousTap:{id:string;time:number}|undefined
  function cancel() {
    previousTap=undefined
    clearTimeout(timer)
    target=undefined; last=undefined; consumed=true
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || (actions && !actions.enabled())) return
    pointers.add(e.pointerId)
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    last = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : undefined
    if(pointers.size!==1){cancel();return}
    consumed=false;dragging=false
    const rect=canvas.getBoundingClientRect()
    target=actions?.pick(e.clientX-rect.left,e.clientY-rect.top)
    if(target) timer=window.setTimeout(()=>{
      if(!canvas.hasPointerCapture(e.pointerId)){cancel();return}
      if(target && actions?.enabled()){
        previousTap=undefined;consumed=true
        if(!actions.tapOnly?.(target))actions.hold(target)
      }
    },800)
  }, options)
  canvas.addEventListener('pointermove', e => {
    if (!last || !pointers.has(e.pointerId)) return
    if(!canvas.hasPointerCapture(e.pointerId)){cancel();return}
    if(actions && (!actions.enabled() || consumed)) {cancel();return}
    if(actions && !dragging && Math.hypot(last.x-e.clientX,last.y-e.clientY)<=12) return
    previousTap=undefined;dragging=true;clearTimeout(timer);target=undefined
    camera.pan(last.x - e.clientX, last.y - e.clientY)
    last = { x: e.clientX, y: e.clientY }
    repaint()
  }, options)
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    const id=target, previous=previousTap
    const tapped=e.type==='pointerup' && canvas.hasPointerCapture(e.pointerId) && !consumed && !dragging && last &&
      Math.hypot(last.x-e.clientX,last.y-e.clientY)<=12
    cancel()
    if(!tapped || !id || !actions?.enabled())return
    if(actions.tapOnly?.(id))actions.tap(id)
    else if(previous?.id===id && e.timeStamp-previous.time<=300)actions.name(id)
    else {
      previousTap={id,time:e.timeStamp}
      actions.tap(id)
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(event, release, options)
  }
  const directions: Record<string, [number,number]> = {
    ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1],
  }
  canvas.addEventListener('keydown', e => {
    if(actions && !actions.enabled())return
    const step = directions[e.key]
    if (!step) return
    e.preventDefault()
    camera.pan(step[0] * 48, step[1] * 48)
    repaint()
  }, options)
  if(actions) canvas.addEventListener('contextmenu',e=>e.preventDefault(),options)
  return {cancel(){cancel();pointers.clear()},destroy(){cancel();listeners.abort()}}
}
