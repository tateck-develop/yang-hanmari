import test from 'node:test'
import assert from 'node:assert/strict'
import { Population, appearance, intervals } from '../src/core/sheep/population.ts'
import { stepFlock } from '../src/core/sheep/behavior.ts'
import { walkable } from '../src/scene/field/world.ts'

function fixture(interval = 10) {
  let now = 0, seed = 123
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 2**32)
  const world = new Population(0,540,interval,()=>now,random)
  return {world,at(ms) {now=ms;world.poll()}}
}
test('five intervals, immediate first visitor, cumulative ceiling and exclusive end',()=>{
  for (const interval of intervals) {
    const {world,at}=fixture(interval)
    assert.equal(world.total,1)
    at(interval*60000-1);assert.equal(world.total,1)
    for(let t=interval;t<540;t+=interval) {
      at(t*60000)
      assert.equal(world.total,1+t/interval)
    }
    at(540*60000)
    assert.equal(world.total,Math.ceil(540/interval))
    assert.equal(world.animals.size,world.total)
    assert.equal(world.add(),undefined)
  }
  let now=0
  const short=new Population(0,12,5,()=>now)
  now=12*60000;short.poll();assert.equal(short.total,1)
})
test('resume starts a new interval; reopening and delayed polling never replay missed intervals',()=>{
  const {world,at}=fixture(1)
  world.visibility(true);at(600000);assert.equal(world.total,1)
  world.visibility(false);at(659999);assert.equal(world.total,1)
  at(660000);assert.equal(world.total,2)
  at(1200000);assert.equal(world.total,3)
  const reopened=new Population(0,540,1,()=>1200000)
  assert.equal(reopened.total,1)
})
test('named visitor carries the same look and history; counting is idempotent and consumes the slot',()=>{
  const {world}=fixture()
  const friend={id:'past-visitor',name:'구름',look:appearance(41),personality:'졸림',firstMet:-999,lastMet:-400,visits:2}
  const sheep=world.add(JSON.parse(JSON.stringify(friend)))
  assert.deepEqual(sheep.look,appearance(41))
  assert.deepEqual(sheep.friend,{...friend,lastMet:0,visits:3})
  assert.equal(world.add(friend),undefined)
  assert.ok(world.count(sheep.id));assert.ok(!world.count(sheep.id))
  assert.equal(world.add(friend),undefined)
  while(world.total<world.limit) assert.ok(world.add())
  assert.equal(world.total,54);assert.equal(world.counted,1);assert.equal(world.animals.size,53)
  assert.equal(world.add(),undefined)
})
test('540 unique sheep keep valid world coordinates through movement and transitions',()=>{
  const {world}=fixture(1)
  while(world.total<540) assert.ok(world.add())
  const seen=new Set()
  for(let t=0;t<200;t++){
    stepFlock(world,0.2)
    for(const s of world.animals.values()){
      assert.ok(walkable(s.x,s.y));seen.add(s.behavior)
    }
  }
  assert.equal(seen.size,7)
  assert.equal(new Set([...world.animals.values()].map(s=>s.encounter)).size,540)
})

test('nearby behavior uses a partner and a cooldown; shy sheep keep their distance',()=>{
  const world=new Population(0,540,1,()=>0,()=>0.1)
  const [a]=world.animals.values()
  const b=world.add()
  Object.assign(a,{x:730,y:810,personality:'사교적'})
  Object.assign(b,{x:770,y:810,behavior:'sleep',remaining:20})
  const decide=()=>{a.remaining=0;a.socialWait=0;stepFlock(world,0.2)}
  decide()
  assert.equal(a.behavior,'sleep')
  assert.ok(a.socialWait>10)
  b.behavior='walk';b.target={x:800,y:835}
  decide()
  assert.equal(a.behavior,'walk')
  assert.deepEqual(a.target,{x:760,y:851})
  a.personality='소심함'
  decide()
  assert.ok(a.target.x<a.x)
})
