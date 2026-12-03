import { walkable } from '../../scene/field/world.ts'
import type { Behavior, Personality, Point, Population, Sheep } from './population.ts'

const actions: Behavior[] = ['idle','walk','sit','rest','sleep','stretch','hop']
const traits: Record<Personality,{weights:number[]; speed:number; patience:number}> = {
  느긋함:{weights:[30,16,22,19,8,5,0],speed:13,patience:1.4},
  호기심:{weights:[19,49,9,6,4,8,5],speed:22,patience:0.85},
  소심함:{weights:[35,20,20,12,5,7,1],speed:19,patience:1.15},
  사교적:{weights:[20,40,15,9,6,7,3],speed:19,patience:1},
  졸림:{weights:[13,10,17,20,32,8,0],speed:12,patience:1.6},
  활발함:{weights:[12,43,6,4,2,12,21],speed:28,patience:0.8},
}
function decide(s: Sheep, world: Population, neighbor?: Sheep, pointer?: Point) {
  const rng=world.random, trait=traits[s.personality]
  let roll=rng()*100
  s.behavior=actions[trait.weights.findIndex(w=>(roll-=w)<0)] ?? 'idle'
  s.remaining=(2+rng()*5)*trait.patience
  if(s.behavior==='stretch' || s.behavior==='hop') s.remaining=1.2+rng()*0.6
  const angle=rng()*Math.PI*2
  s.target={x:s.x+Math.cos(angle)*100,y:s.y+Math.sin(angle)*55}
  if(neighbor && s.socialWait<=0 && rng()<(s.personality==='사교적'?0.65:0.18)) {
    s.socialWait=12+rng()*18
    const side=neighbor.x>=s.x ? -1 : 1
    s.direction=-side
    if(s.personality==='소심함') {
      s.behavior='walk'; s.target={x:s.x+side*85,y:s.y+18}
    } else if(neighbor.behavior==='sleep' && Math.hypot(s.x-neighbor.x,s.y-neighbor.y)<65) {
      s.behavior='sleep'
    } else if(neighbor.behavior==='walk') {
      s.behavior='walk'; s.target={x:neighbor.target.x+side*40,y:neighbor.target.y+16}
    } else if(s.personality==='사교적') {
      s.behavior='walk'; s.target={x:neighbor.x+side*35,y:neighbor.y+12}
    } else s.behavior='idle'
  } else if(s.personality==='호기심' && pointer && Math.hypot(pointer.x-s.x,pointer.y-s.y)<140) {
    s.direction=pointer.x<s.x ? -1 : 1
    if(walkable(pointer.x,pointer.y)) { s.behavior='walk'; s.target=pointer }
  }
}

export function stepFlock(world: Population, dt: number, pointer?: Point) {
  world.grid.rebuild(world.animals.values())
  for(const s of world.animals.values()) {
    s.prevX=s.x; s.prevY=s.y
    s.remaining-=dt; s.socialWait-=dt
    const neighbor=world.grid.closest(s,94,s)
    if(s.remaining<=0) decide(s,world,neighbor,pointer)
    const moving=s.behavior==='walk' || s.behavior==='hop'
    const dx=s.target.x-s.x, dy=s.target.y-s.y, distance=Math.max(1,Math.hypot(dx,dy))
    const speed=moving ? traits[s.personality].speed : 0
    let vx=speed*dx/distance, vy=speed*dy/distance
    if(neighbor && moving) {
      const nx=s.x-neighbor.x, ny=s.y-neighbor.y, gap=Math.max(1,Math.hypot(nx,ny))
      const push=Math.max(0,30-gap)*0.85
      vx+=nx/gap*push; vy+=ny/gap*push
    }
    const blend=1-Math.exp(-dt*4)
    s.vx+=(vx-s.vx)*blend; s.vy+=(vy-s.vy)*blend
    const x=s.x+s.vx*dt, y=s.y+s.vy*dt
    if(walkable(x,y)) {s.x=x; s.y=y}
    else {
      s.target={x:s.x-s.vx*2,y:s.y-s.vy*2}
      s.vx=0; s.vy=0
    }
    if(moving && distance<5) {s.behavior='idle'; s.remaining=1+world.random()}
    if(Math.abs(s.vx)>3) s.direction=Math.sign(s.vx)
  }
}
