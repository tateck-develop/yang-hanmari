import { Population, appearance, type Interval, type Personality, type Point } from '../../core/sheep/population'
import { stepFlock } from '../../core/sheep/behavior'
import type { Container } from 'pixi.js'
import type { loadSheepFactory } from '../sheepMotion'
import type { FieldCamera } from './world'
import type { NightField } from './nightField'
import { opaqueAt } from './pick'

type Factory = Awaited<ReturnType<typeof loadSheepFactory>>
export function createFlock(actors: Container, camera: FieldCamera, makeRig: Factory, night?:NightField) {
  let offset = 0
  const now = night?.now ?? (() => Date.now()+offset)
  function session(interval:Interval) {
    const sessionStart=now()
    const population=new Population(sessionStart,540,interval,now)
    population.friend={id:'fixture-cloud',name:'구름',look:appearance(2813),personality:'사교적',
      firstMet:sessionStart-2*86400000,lastMet:sessionStart-86400000,visits:2}
    return population
  }
  let world = night?.world ?? session(10)
  const visuals = new Map<string,{rig: ReturnType<Factory>; age:number; lag:number}>()
  let accumulator=0, frame=0, selected='', interest: Point | undefined
  const step=0.2
  function release(id:string) {
    visuals.get(id)?.rig.sheep.destroy({children:true})
    visuals.delete(id)
  }
  function reset(interval:Interval) {
    for(const id of visuals.keys()) release(id)
    offset=0; accumulator=0; selected=''; interest=undefined
    world=session(interval)
    world.visibility(document.hidden)
  }
  function focus(id:string) {
    const s=world.animals.get(id)
    if(s) { selected=id; camera.x=s.x; camera.y=s.y-85; camera.pan(0,0) }
  }
  function update(dt:number, minimal:boolean) {
    if(!night)world.poll()
    if(!minimal && (!night || night.record.phase==='active')) accumulator+=dt
    while(accumulator>=step) { stepFlock(world,step,interest); accumulator-=step }
    frame++
    let index=0
    for(const s of world.animals.values()) {
      index++
      const size=0.32+(s.y-735)*0.0007
      const mix=accumulator/step
      const x=s.prevX+(s.x-s.prevX)*mix, y=s.prevY+(s.y-s.prevY)*mix
      const halfW=camera.width/(2*camera.scale), halfH=camera.height/(2*camera.scale)
      const visible=Math.abs(x-camera.x)<halfW+105*size && y>camera.y-halfH && y-165*size<camera.y+halfH
      let visual=visuals.get(s.id)
      if(!visible) {
        if(visual) visual.rig.sheep.renderable=false
        continue
      }
      if(!visual) {
        const rig=makeRig(s.look)
        rig.sheep.label='sheep'
        actors.addChild(rig.sheep)
        visual={rig,age:Math.max(0,(now()-s.born)/1000),lag:0}
        visuals.set(s.id,visual)
      }
      const node=visual.rig.sheep
      const reentered=!node.renderable
      node.renderable=true
      node.position.set(x,y)
      node.zIndex=y
      node.scale.set(-s.direction*size,size)
      visual.age+=dt
      node.alpha=minimal ? 1 : Math.min(1,visual.age/0.8)
      const record=night?.record
      let pose=s.behavior
      if(record?.ending){
        const progress=(now()-record.endingAt)/record.duration
        const t=progress-(index%7)*.045
        if(record.ending==='quiet' && t>0)pose=t>.4?'sleep':t>.18?'rest':'sit'
        if(record.ending==='dawn')pose=t>.55?'rest':'stretch'
      }
      visual.rig.setPose(pose)
      visual.lag+=dt
      // Stagger articulation under load. Feet positions and depth update each frame.
      const cadence=world.animals.size>100 ? 4 : world.animals.size>50 ? 2 : 1
      if(reentered || (frame+index)%cadence===0) {
        visual.rig.draw(minimal ? (record?.ending ? 1 : 0) : Math.min(0.3,visual.lag),minimal)
        visual.lag=0
      }
    }
  }
  return {
    update, reset, focus,
    release,
    react(id:string,minimal?:boolean){
      const animal=world.animals.get(id)
      if(animal)visuals.get(id)?.rig.react(animal.personality,animal.behavior,minimal)
    },
    pick(x:number,y:number) {
      actors.sortChildren()
      for(let i=actors.children.length-1;i>=0;i--){
        const node=actors.children[i]
        if(node.label==='sheep' && opaqueAt(node,{x,y})){
          for(const [id,v] of visuals)if(v.rig.sheep===node)return id
        }
      }
    },
    interest(point?:Point) {interest=point},
    visibility(hidden:boolean) {world.visibility(hidden);accumulator=0;interest=undefined},
    advance() { offset+=world.interval*60000; world.poll() },
    add(personality?:Personality,seed?:number) { const s=world.add(undefined,personality,seed); if(s) focus(s.id) },
    fixture() {
      const s=world.friend && world.add(world.friend)
      if(s) focus(s.id)
    },
    count() {
      const id=selected || world.animals.keys().next().value
      if(id && world.count(id)) {release(id);selected=''}
    },
    load(n:number) {
      reset(1)
      for(let i=1;i<n;i++) world.add()
    },
    summary() {
      const s=world.animals.get(selected) ?? world.animals.values().next().value
      return {total:world.total, current:world.animals.size, counted:world.counted, interval:world.interval,
        visible:Array.from(visuals.values()).filter(v=>v.rig.sheep.renderable).length,
        detail:s ? [s.id,s.personality,s.look.seed,s.behavior,s.friend?.name,s.friend?.visits].filter(v=>v!=null).join(' · ') : '—'}
    },
    destroy() {for(const id of visuals.keys()) release(id)},
  }
}
