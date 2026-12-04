import test from 'node:test'
import assert from 'node:assert/strict'
import {NightController} from '../src/core/night/controller.ts'
import {defaults} from '../src/core/night/session.ts'
import {placeStar} from '../src/core/night/memo.ts'

globalThis.matchMedia=()=>({matches:false})
function fixture(){
  let active,hold,fail=false,t=+new Date(2026,11,3,23,59)
  const memos=new Map(),album=new Map()
  const store={
    active:async()=>structuredClone(active),memos:async()=>[...memos.values()],nights:async()=>[...album.values()],friends:async()=>[],
    async saveDraft(n){active.drafts={...n.drafts};active.lastActivity=n.lastActivity},
    async save(n,change,archive){
      const snapshot=structuredClone(n)
      if(change){
        if(hold)await hold
        if(fail)throw Error('quota')
        if(change.memo)memos.set(change.id,change.memo);else memos.delete(change.id)
      }
      active=snapshot
      if(snapshot.ending)album.set(snapshot.id,snapshot)
      else if(archive)album.set(archive.id,archive)
    },
  }
  return {store,create:()=>new NightController(store,defaults,()=>t),advance:ms=>{t+=ms},
    block(){let unblock;hold=new Promise(resolve=>{unblock=resolve});return unblock},fail:v=>{fail=v}}
}
test('memo commit racing checkpoint and dawn preserves one star, snapshot and encounter',async()=>{
  const f=fixture(),c=f.create();await c.open()
  c.draft('new','첫 줄\n둘째 줄')
  const unblock=f.block(),write=c.changeMemo('new','save')
  assert.equal(await c.changeMemo('new','save'),false);assert.equal(c.record.stars.length,0)
  c.save();f.advance(8*3600000);c.tick();f.advance(9000);c.tick()
  unblock();assert(await write);await c.flush()
  const [night]=await f.store.nights(),[memo]=await f.store.memos()
  assert.equal(memo.text,'첫 줄\n둘째 줄');assert.deepEqual(night.stars,[memo.star]);assert.deepEqual(night.memoIds,[memo.id])
  assert.equal(night.drafts.new,undefined);assert.equal(night.phase,'complete')
  assert.equal((await f.store.active()).population.seen.length,1)
})
test('failed edits and deletes keep the last committed text, star, and draft across midnight',async()=>{
  const f=fixture();let c=f.create();await c.open()
  c.draft('new','  ');assert.equal(await c.changeMemo('new','save'),false)
  c.draft('new','처음');assert(await c.changeMemo('new','save'))
  const [m]=c.memos.values()
  f.advance(120000);c.draft(m.id,'수정본');f.fail(true)
  assert.equal(await c.changeMemo(m.id,'save'),false);assert.equal(await c.changeMemo(m.id,'delete'),false)
  await c.flush();c=f.create();await c.open();assert.equal(c.memos.get(m.id).text,'처음')
  assert.equal(c.record.drafts[m.id],'수정본');assert.deepEqual(c.record.stars,[m.star])
  f.fail(false);assert(await c.changeMemo(m.id,'save'));assert.equal(c.memos.get(m.id).text,'수정본')
  assert(await c.changeMemo(m.id,'delete'));assert.equal(c.record.stars.length,0);assert.equal(c.memos.size,0)
})
test('crowded and offscreen placement has a bounded random search',()=>{
  const occupied=Array.from({length:800},(_,i)=>({memoId:String(i),x:780,y:295}))
  let rolls=0
  const star=placeStar('dense',occupied,{left:800,right:700,top:500,bottom:350},()=>{rolls++;return .5})
  assert(rolls<=97);assert(Number.isFinite(star.x)&&Number.isFinite(star.y));assert.equal(star.memoId,'dense')
})
