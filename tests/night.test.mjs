import test from 'node:test'
import assert from 'node:assert/strict'
import { sleepWindow, defaults, validSettings, advanceNight, wake, grace } from '../src/core/night/session.ts'
import { NightController } from '../src/core/night/controller.ts'
import { Population, appearance } from '../src/core/sheep/population.ts'
import { countWords,effectKind } from '../src/core/sheep/effects.ts'

globalThis.matchMedia=()=>({matches:false})
const at=(day,h,m=0)=>+new Date(2026,11,day,h,m)
function memory(){
  let active;const nights=new Map(),friends=new Map()
  return { active:async()=>structuredClone(active), nights:async()=>[...nights.values()],friends:async()=>[...friends.values()],memos:async()=>[],
    async save(record){
      active=structuredClone(record)
      if(record.ending)nights.set(record.id,structuredClone(record))
      for(const s of [...record.population.animals,...record.population.counted.map(x=>x.sheep)])
        if(s.friend)friends.set(s.id,structuredClone(s.friend))
    }}
}
test('review navigation skips archived dates after a tab clock resets and preserves pending sessions',async()=>{
  const store=memory();let t=at(4,22)
  let c=new NightController(store,defaults,()=>t);await c.open();await c.flush()
  t=at(2,22);c=new NightController(store,defaults,()=>t);await c.open()
  assert.equal(c.nextReviewNight(),at(4,22))
  t=c.nextReviewNight();c.tick();assert.equal(c.record.id,'2026-12-04')
  t=c.record.end;c.tick();t+=8000;c.tick();await c.flush()
  t=at(2,12);c=new NightController(store,{...defaults,start:'23:30'},()=>t);await c.open()
  assert.equal(c.nextReviewNight(),at(5,23,30))
  t=c.nextReviewNight();c.tick();assert.equal(c.record.id,'2026-12-05')
  assert.equal(c.records.size,1)
})
test('local windows include start, exclude end, keep start date across midnight',()=>{
  assert(!validSettings({...defaults,start:defaults.end}))
  assert(!validSettings({...defaults,end:'24:00'}))
  assert(!sleepWindow(at(2,21,59),defaults))
  assert.equal(sleepWindow(at(2,22),defaults).id,'2026-12-02')
  assert.equal(sleepWindow(at(3,0),defaults).id,'2026-12-02')
  assert(!sleepWindow(at(3,7),defaults))
  const day={...defaults,start:'13:00',end:'15:00'}
  assert.equal(sleepWindow(at(3,14),day).start,at(3,13))
  assert(!sleepWindow(at(3,15),day))
})
test('local daylight saving transitions use the actual length of the window',()=>{
  const zone=process.env.TZ
  try{
    process.env.TZ='America/New_York'
    const spring=sleepWindow(+new Date(2026,2,8,5),defaults)
    const fall=sleepWindow(+new Date(2026,10,1,5),defaults)
    assert.equal((spring.end-spring.start)/3600000,8)
    assert.equal((fall.end-fall.start)/3600000,10)
  }finally{if(zone)process.env.TZ=zone;else delete process.env.TZ}
})
test('idle acknowledgement resets activity; disabled idle and morning tie take precedence',()=>{
  const start=at(3,22),n={settings:{...defaults},phase:'active',lastActivity:start,start,end:start+9*3600000}
  advanceNight(n,start+15*60000);assert.equal(n.phase,'check')
  assert(wake(n,start+16*60000));assert.equal(n.lastActivity,start+16*60000)
  n.settings.idle=false;advanceNight(n,start+4*3600000);assert.equal(n.phase,'active')
  n.settings.idle=true;n.lastActivity=n.end-15*60000-grace
  advanceNight(n,n.end);assert.equal(n.ending,'dawn')
  advanceNight(n,n.end+8000);assert.equal(n.phase,'complete')
})
test('names, count, scene and linked stars survive quiet ending, resume and one archive',async()=>{
  const store=memory();let t=at(3,22)
  let c=new NightController(store,defaults,()=>t);await c.open()
  const [s]=c.world.animals.values()
  c.rename(s.id,'구름');c.rename(s.id,'별이');const look=s.look
  c.record.memoIds=['memo-fixture'];c.record.stars=[{memoId:'memo-fixture',x:25,y:36}]
  c.capture=()=>({camera:{x:640,y:580},sceneryTime:17})
  assert(c.count(s.id));assert(!c.count(s.id));await c.flush()
  c=new NightController(store,defaults,()=>t);await c.open()
  assert.equal(c.world.total,1);assert.equal(c.world.counted,1);assert(!c.world.animals.has(s.id))
  t+=20*60000;c.tick();assert.equal(c.record.ending,'quiet')
  t+=8000;c.tick();await c.flush();assert.equal(c.record.phase,'suspended')
  c=new NightController(store,defaults,()=>t);await c.open()
  assert.equal(c.record.phase,'active');assert.match(c.notice,/아직/)
  assert.deepEqual(c.record.camera,{x:640,y:580});assert.equal(c.record.stars[0].x,25)
  assert.equal(c.world.friends.get(s.id).visits,1);assert.deepEqual(c.world.friends.get(s.id).look,look)
  t=c.record.end;c.tick();t+=8000;c.tick();await c.flush()
  assert.equal((await store.nights()).length,1);assert.equal((await store.nights())[0].ending,'dawn')
})
test('unopened days stay empty, quiet stays quiet across morning, storage failures surface',async()=>{
  let t=at(3,12);const store=memory(),c=new NightController(store,defaults,()=>t)
  await c.open();assert.equal(c.record,undefined);assert.equal((await store.nights()).length,0)
  t=at(3,22);c.tick();t+=21*60000;c.tick();t+=8000;c.tick();t=at(4,7);c.tick()
  assert.equal(c.records.size,1);assert.equal([...c.records.values()][0].ending,'quiet')
  await c.flush()
  t=at(4,22);c.tick();await c.flush()
  const save=store.save
  store.save=async()=>{throw Error('quota')}
  t=c.record.end;c.tick();t+=8000;c.tick();await c.flush()
  assert.match(c.error,/저장/);assert.equal(c.record,undefined)
  store.save=save;c.retry();await c.flush()
  assert.equal(c.error,'');assert.equal((await store.nights()).length,2)
})
test('moving the clock before the night and back restores the original encounter',async()=>{
  const store=memory();let t=at(3,22)
  let c=new NightController(store,defaults,()=>t);await c.open()
  const first=[...c.world.animals.keys()][0]
  t-=60000;c.tick();await c.flush();assert.equal(c.record,undefined)
  c=new NightController(store,defaults,()=>t);await c.open();assert.equal(c.record,undefined)
  t+=60000;c.tick()
  assert.equal(c.world.total,1);assert(c.world.animals.has(first))
})
test('multiple friends return once, counts and words are encounter based',()=>{
  const friends=['one','two'].map((id,i)=>({id,name:'구름',look:appearance(i),personality:'졸림',firstMet:-20,lastMet:-10,visits:1}))
  let t=0
  const w=new Population(0,540,10,()=>t,()=>0.1,undefined,friends)
  const a=[...w.animals.values()][0];w.count(a.id);t=600000;w.poll()
  assert.equal(w.total,2);const b=[...w.animals.values()][0];assert.notEqual(a.id,b.id)
  assert.equal(b.friend.visits,2);assert.equal(w.add(a.friend),undefined)
  assert.deepEqual([.49,.5,.79,.8].map(effectKind),[0,1,1,2])
  assert.deepEqual([1,2,3,20,21,540].map(countWords),['양 한마리','양 두마리','양 세마리','양 스무마리','양 스물한마리','양 540마리'])
})
