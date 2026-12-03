import test from 'node:test'
import assert from 'node:assert/strict'
import {fieldInput} from '../src/scene/field/input.ts'

test('tap pairs follow the selected ID, release times and gesture cancellation',()=>{
  const canvas=new EventTarget(), calls=[]
  const pointerIds=new Set()
  Object.assign(canvas,{
    setPointerCapture:id=>pointerIds.add(id),hasPointerCapture:id=>pointerIds.has(id),
    focus(){},getBoundingClientRect:()=>({left:0,top:0}),
  })
  globalThis.window={setTimeout}
  const input=fieldInput(canvas,{pan(){}},()=>{},{
    enabled:()=>true,pick:x=>x<40?'a':'b',
    tap:id=>calls.push('tap '+id),name:id=>calls.push('name '+id),hold:id=>calls.push('hold '+id),
  })
  function send(type,t,x,id=1){
    const e=new Event(type)
    Object.defineProperty(e,'timeStamp',{value:t})
    Object.assign(e,{pointerId:id,clientX:x,clientY:5,button:0})
    canvas.dispatchEvent(e)
  }
  function tap(t,x=10){send('pointerdown',t-5,x);send('pointerup',t,x)}
  try{
    tap(10);tap(310);tap(500);tap(801);tap(810,70);tap(820)
    assert.deepEqual(calls.splice(0),['tap a','name a','tap a','tap a','tap b','tap a'])
    for(const event of ['pointercancel','lostpointercapture']){
      send('pointerdown',850,10);send(event,860,10);tap(890)
      assert.deepEqual(calls.splice(0),['tap a'])
    }
    send('pointerdown',920,10);send('pointermove',930,23);send('pointerup',940,23);tap(950)
    assert.deepEqual(calls.splice(0),['tap a'])
    send('pointerdown',960,10);send('pointerdown',965,10,2)
    send('pointerup',970,10,2);send('pointerup',975,10);tap(980)
    assert.deepEqual(calls.splice(0),['tap a'])
    input.cancel();tap(1000)
    assert.deepEqual(calls,['tap a'])
  }finally{input.destroy();delete globalThis.window}
})
