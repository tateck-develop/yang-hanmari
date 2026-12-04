import type {NightController} from './controller'

export const soundLabels={touch:'양 교감',puff:'솜구름',sparkle:'스파클',trail:'구름 꼬리',name:'이름 저장',register:'별 등록',open:'별 열람'} as const
export type Sound=keyof typeof soundLabels
const files=import.meta.glob<string>('../../assets/audio/*.wav',{eager:true,query:'?url',import:'default'})

export function nightAudio(c:NightController,report:(message:string)=>void){
  let ctx:AudioContext|undefined,music:GainNode,fx:GainNode,loop:AudioBufferSourceNode|undefined
  let loading=false,disposed=false,last=-Infinity,fading=false
  let stopTimer=0
  const buffers=new Map<string,Promise<AudioBuffer>>(),voices=new Set<AudioBufferSourceNode>()
  const active=()=>!disposed && !document.hidden && (c.record?.phase==='active'||c.record?.phase==='check')
  function buffer(key:string){
    let pending=buffers.get(key)
    if(!pending){
      pending=fetch(files['../../assets/audio/'+key+'.wav']).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(bytes=>ctx!.decodeAudioData(bytes))
      buffers.set(key,pending);pending.catch(()=>buffers.delete(key))
    }
    return pending
  }
  function stopLoop(){clearTimeout(stopTimer);stopTimer=0;if(loop){loop.stop();loop.disconnect();loop=undefined}}
  function volume(bus:GainNode,value:number){
    const t=ctx!.currentTime
    bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(value,t,.025)
  }
  function sync(){
    if(!ctx||disposed)return
    if(c.record?.phase==='ending'&&!document.hidden)return
    fading=false
    volume(music,c.settings.bgm?c.settings.bgmVolume/100:0)
    volume(fx,c.settings.sfx?c.settings.sfxVolume/100:0)
    if(!active()){stopLoop();return}
    if(!c.settings.bgm||!c.settings.bgmVolume){
      if(loop&&!stopTimer)stopTimer=window.setTimeout(stopLoop,120)
      return
    }
    clearTimeout(stopTimer);stopTimer=0
    if(loop||loading||ctx.state!=='running')return
    loading=true
    void buffer('moon-meadow').then(data=>{
      if(!active()||!ctx||ctx.state!=='running'||!c.settings.bgm||!c.settings.bgmVolume)return
      music.gain.cancelScheduledValues(ctx.currentTime);music.gain.setValueAtTime(0,ctx.currentTime)
      music.gain.linearRampToValueAtTime(c.settings.bgmVolume/100,ctx.currentTime+.18)
      loop=ctx.createBufferSource();loop.buffer=data;loop.loop=true;loop.connect(music);loop.start()
    }).catch(failure).finally(()=>{loading=false})
  }
  function failure(){if(!disposed)report('소리를 재생할 수 없어요. 소리 설정에서 다시 시도해 주세요.')}
  async function unlock(){
    if(!active())return
    try{
      if(!ctx){ctx=new AudioContext();music=ctx.createGain();fx=ctx.createGain();music.connect(ctx.destination);fx.connect(ctx.destination)
        music.gain.value=0;fx.gain.value=0}
      if(ctx.state!=='running')await ctx.resume()
      sync()
    }catch{failure()}
  }
  async function play(key:Sound){
    if(!ctx||!active()||!c.settings.sfx||!c.settings.sfxVolume||performance.now()-last<130)return
    const session=c.record
    last=performance.now()
    try{
      const data=await buffer(key)
      if(!active()||c.record!==session||ctx.state!=='running'||!c.settings.sfx||!c.settings.sfxVolume||voices.size>=4)return
      const voice=ctx.createBufferSource();voice.buffer=data;voice.connect(fx);voices.add(voice)
      voice.onended=()=>{voice.disconnect();voices.delete(voice)};voice.start()
    }catch{failure()}
  }
  function fade(ms:number){
    if(!ctx||fading)return
    fading=true
    for(const bus of [music,fx]){
      const t=ctx.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setValueAtTime(bus.gain.value,t)
      bus.gain.linearRampToValueAtTime(0,t+ms/1000)
    }
  }
  function visibility(){
    if(!ctx)return
    if(document.hidden){stopLoop();for(const v of voices)v.stop();void ctx.suspend().catch(failure)}
    else if(active())void unlock()
  }
  const listeners=new AbortController()
  for(const event of ['pointerdown','pointerup','keydown'])document.addEventListener(event,unlock,{capture:true,signal:listeners.signal})
  document.addEventListener('visibilitychange',visibility,{signal:listeners.signal})
  c.onFadeAudio=fade
  c.onMemoEvent=e=>void play(e==='registered'?'register':'open')
  return {sync,play,dispose(){
    disposed=true;listeners.abort();c.onMemoEvent=undefined;c.onFadeAudio=undefined;stopLoop()
    if(ctx)void ctx.close().catch(()=>{})
  }}
}
