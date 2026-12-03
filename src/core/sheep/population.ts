import { walkable } from '../../scene/field/world.ts'

export const intervals = [1, 5, 10, 20, 30] as const
export type Interval = typeof intervals[number]
export const personalities = ['느긋함', '호기심', '소심함', '사교적', '졸림', '활발함'] as const
export type Personality = typeof personalities[number]
export type Behavior = 'idle' | 'walk' | 'sit' | 'rest' | 'sleep' | 'stretch' | 'hop'
export interface Point { x: number; y: number }
export function appearance(seed: number) {
  let state = seed >>> 0
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  return { seed, version: 1, fleece: [0xffffff,0xffeed2,0xe5d2be,0xdedee1][Math.floor(next()*4)],
    breadth: 0.92 + next()*0.16, ear: 0.82 + next()*0.36, cheek: 0.94 + next()*0.12,
    blinkPeriod: 3.4 + next()*2.1, phase: next()*6.28 }
}
export interface Friend {
  id: string; name: string; look: ReturnType<typeof appearance>; personality: Personality
  firstMet: number; lastMet: number; visits: number
}
export interface Sheep extends Point {
  id: string; encounter: string; look: ReturnType<typeof appearance>; personality: Personality
  friend?: Friend; born: number; behavior: Behavior; remaining: number; direction: number
  target: Point; vx: number; vy: number; prevX: number; prevY: number; socialWait: number
}
export interface PopulationSnapshot {
  animals: Sheep[]
  counted: Array<{ sheep: Sheep; countedAt: number }>
  seen: string[]
}
export class Neighbors {
  private cells = new Map<number, Sheep[]>()
  private key(x: number,y: number) { return Math.floor(x/96) + Math.floor(y/96)*32 }
  add(s: Sheep) {
    const key = this.key(s.x,s.y)
    const bucket = this.cells.get(key)
    if (bucket) bucket.push(s)
    else this.cells.set(key,[s])
  }
  rebuild(sheep: Iterable<Sheep>) {
    this.cells.clear()
    for (const s of sheep) this.add(s)
  }
  closest(p: Point, radius: number, except?: Sheep) {
    const center = this.key(p.x,p.y)
    let best: Sheep | undefined, distance = radius * radius
    for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
      const cell = this.cells.get(center+dx+dy*32)
      if (!cell) continue
      for (const s of cell) {
        const d = (p.x-s.x)**2+(p.y-s.y)**2
        if (s !== except && d < distance) { best=s; distance=d }
      }
    }
    return best
  }
}

export class Population {
  readonly animals = new Map<string, Sheep>()
  readonly grid = new Neighbors()
  readonly limit: number
  readonly end: number
  private readonly seen = new Set<string>()
  private readonly removed = new Map<string,{sheep:Sheep; countedAt:number}>()
  readonly friends = new Map<string,Friend>()
  private paused = false
  private next: number
  counted = 0
  friend?: Friend
  readonly interval: Interval
  private readonly clock: () => number
  readonly random: () => number
  readonly start: number
  constructor(start: number, minutes: number, interval: Interval, clock = Date.now, random = Math.random,
    saved?: PopulationSnapshot, friends: Friend[] = []) {
    this.start=start; this.clock=clock; this.random=random; this.interval=interval
    this.end=start+minutes*60000
    this.limit=Math.ceil(minutes/interval)
    this.next=clock()+interval*60000
    for (const friend of friends) this.friends.set(friend.id,friend)
    if (saved) {
      for (const s of saved.animals) this.animals.set(s.id,s)
      for (const entry of saved.counted) this.removed.set(entry.sheep.id,entry)
      for (const id of saved.seen) this.seen.add(id)
      this.counted=this.removed.size
      this.grid.rebuild(this.animals.values())
    } else this.add(this.returningFriend())
  }
  get total() { return this.seen.size }
  visibility(hidden: boolean) {
    if (this.paused && !hidden) this.next=this.clock()+this.interval*60000
    this.paused=hidden
  }
  poll() {
    const now=this.clock()
    if (this.paused || now<this.next) return
    this.next=now+this.interval*60000
    return this.add(this.returningFriend())
  }
  private returningFriend() {
    const eligible=[...this.friends.values()].filter(f=>!this.seen.has(f.id))
    if (!eligible.length && this.friend && !this.seen.has(this.friend.id)) eligible.push(this.friend)
    if (eligible.length && this.random()<0.15) return eligible[Math.floor(this.random()*eligible.length)]
  }
  snapshot(): PopulationSnapshot {
    return structuredClone({animals:[...this.animals.values()],counted:[...this.removed.values()],seen:[...this.seen]})
  }
  rename(id:string, text:string) {
    const s=this.animals.get(id), name=text.trim()
    if (!s || !name || [...name].length>24) return false
    s.friend={...(s.friend ?? {id,look:s.look,personality:s.personality,firstMet:s.born,lastMet:s.born,visits:1}),name}
    this.friends.set(id,s.friend)
    return true
  }
  add(friend?: Friend, personality?: Personality, seed?: number) {
    const now=this.clock()
    if (this.paused || now<this.start || now>=this.end || this.total>=this.limit) return
    const id=friend?.id ?? `sheep-${this.start}-${this.total+1}`
    if (this.seen.has(id)) return
    let best: Point | undefined, clearance=-1
    for (let attempt=0;attempt<64;attempt++) {
      const local=this.total<10 && attempt<32
      const p=this.total===0 && attempt===0 ? {x:752,y:833} :
        {x:local ? 630+this.random()*260 : 76+this.random()*1380,
         y:local ? 755+this.random()*160 : 736+this.random()*248}
      if (!walkable(p.x,p.y)) continue
      const neighbor=this.grid.closest(p,65)
      const gap=neighbor ? Math.hypot(neighbor.x-p.x,neighbor.y-p.y) : 65
      if (gap>clearance) { best=p; clearance=gap }
      if (gap>53) break
    }
    if (!best) return
    const look=friend?.look ?? appearance(seed ?? Math.floor(this.random()*2**32))
    const nature=friend?.personality ?? personality ?? personalities[Math.floor(this.random()*6)]
    const visit=friend && {...friend,lastMet:now,visits:friend.visits+1}
    const s: Sheep={...best, id, encounter:`${this.start}/${id}`, look, personality:nature,
      friend:visit,born:now,behavior:'idle',remaining:1+this.random()*3,direction:-1,target:best,
      vx:0,vy:0,prevX:best.x,prevY:best.y,socialWait:2+this.random()*8}
    this.animals.set(id,s); this.seen.add(id); this.grid.add(s)
    if (visit) { this.friend=visit; this.friends.set(visit.id,visit) }
    return s
  }
  count(id: string) {
    const sheep=this.animals.get(id)
    if (!sheep) return false
    this.removed.set(id,{sheep,countedAt:this.clock()})
    this.animals.delete(id)
    this.counted++
    this.grid.rebuild(this.animals.values())
    return true
  }
}
