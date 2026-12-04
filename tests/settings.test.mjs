import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,readSettings,reducedMotion} from '../src/core/night/session.ts'
import {readFileSync} from 'node:fs'

test('legacy and partial preferences retain valid fields and repair invalid values independently',()=>{
  const v1={version:1,start:'21:30',end:'06:00',interval:20,idle:false,idleMinutes:30}
  assert.deepEqual(readSettings(v1),{...defaults,...v1})
  assert.deepEqual(readSettings(null),defaults)
  assert.deepEqual(readSettings({bgm:false,sfxVolume:105,bgmVolume:-4,meteors:'no',idleMinutes:3,start:'bad'}),
    {...defaults,bgm:false,sfxVolume:100,bgmVolume:0})
  assert.equal(readSettings({start:'07:00',end:'07:00'}).start,defaults.start)
  for(const system of [false,true]){
    globalThis.matchMedia=()=>({matches:system})
    for(const minimal of [false,true])assert.equal(reducedMotion({...defaults,minimal}),system||minimal)
  }
})
test('audio masters are mono PCM with headroom, a continuous BGM loop, and quiet effect edges',()=>{
  for(const key of ['moon-meadow','touch','puff','sparkle','trail','name','register','open']){
    const wav=readFileSync(new URL('../src/assets/audio/'+key+'.wav',import.meta.url))
    assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt16LE(22),1)
    assert.equal(wav.readUInt32LE(24),24000);assert.equal(wav.readUInt16LE(34),16)
    let peak=0
    for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)))
    assert(peak>500 && peak<8192)
    assert(Math.abs(wav.readInt16LE(44)-wav.readInt16LE(wav.length-2))<256)
    if(key==='moon-meadow')assert.equal((wav.length-44)/48000,32)
    else assert.equal(wav.readInt16LE(44),0)
  }
})
