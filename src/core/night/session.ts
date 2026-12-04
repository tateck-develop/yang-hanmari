import { intervals, type Interval, type Point, type PopulationSnapshot } from '../sheep/population.ts'
import type {Star} from './memo'

export interface Settings { version:1; start:string; end:string; interval:Interval; idle:boolean; idleMinutes:number
  bgm:boolean;bgmVolume:number;sfx:boolean;sfxVolume:number;minimal:boolean;meteors:boolean }
export const defaults:Settings={version:1,start:'22:00',end:'07:00',interval:10,idle:true,idleMinutes:15,
  bgm:true,bgmVolume:35,sfx:true,sfxVolume:20,minimal:false,meteors:true}
export const idleChoices=[5,10,15,30,60]
export const grace=5*60000
export function readSettings(raw:unknown):Settings {
  const next={...defaults}
  if(!raw || typeof raw!=='object')return next
  const data=raw as Record<string,unknown>,time=/^(?:[01]\d|2[0-3]):[0-5]\d$/
  for(const k of ['start','end'] as const)if(typeof data[k]==='string' && time.test(data[k]))next[k]=data[k]
  if(next.start===next.end){next.start=defaults.start;next.end=defaults.end}
  for(const k of ['idle','bgm','sfx','minimal','meteors'] as const)if(typeof data[k]==='boolean')next[k]=data[k]
  for(const k of ['bgmVolume','sfxVolume'] as const)if(typeof data[k]==='number' && Number.isFinite(data[k]))next[k]=Math.max(0,Math.min(100,Math.round(data[k])))
  if(intervals.includes(data.interval as Interval))next.interval=data.interval as Interval
  if(idleChoices.includes(Number(data.idleMinutes)))next.idleMinutes=Number(data.idleMinutes)
  return next
}
export function reducedMotion(s:Settings){return s.minimal || matchMedia('(prefers-reduced-motion: reduce)').matches}
export function validSettings(s:unknown):s is Settings {
  if(!s || typeof s!=='object')return false
  const v=s as Settings, time=/^(?:[01]\d|2[0-3]):[0-5]\d$/
  return v.version===1 && time.test(v.start) && time.test(v.end) && v.start!==v.end &&
    intervals.includes(v.interval) && typeof v.idle==='boolean' && idleChoices.includes(v.idleMinutes)
}
export function sleepWindow(now:number,settings:Settings) {
  if(!validSettings(settings)||!Number.isFinite(now))return
  const date=new Date(now), [sh,sm]=settings.start.split(':').map(Number),[eh,em]=settings.end.split(':').map(Number)
  for(const offset of [0,-1]){
    const start=new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset,sh,sm)
    const end=new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset+Number(settings.end<settings.start),eh,em)
    if(now>=+start && now<+end){
      const nightDate=[start.getFullYear(),String(start.getMonth()+1).padStart(2,'0'),String(start.getDate()).padStart(2,'0')].join('-')
      return {id:nightDate,start:+start,end:+end}
    }
  }
}
export type Phase='active'|'check'|'ending'|'suspended'|'complete'
export interface Night {
  id:string; start:number; end:number; settings:Settings; phase:Phase; lastActivity:number
  ending:'quiet'|'dawn'|null; endingAt:number; duration:number; population:PopulationSnapshot
  camera:Point; sceneryTime:number; memoIds:string[]; stars:Star[]
  drafts?:Record<string,string>
}
export const endingText={
  quiet:'양들도 하나둘 잠이 들었어요. 좋은 꿈을 꾸고 있기를. 오늘 밤의 이야기는 조용히 간직해 둘게요.',
  dawn:'어느새 밤이 지나고 아침이 찾아왔어요. 긴 밤을 보내느라 수고했어요. 오늘 밤에는 조금 더 편안히 잠들 수 있기를.',
}
export function advanceNight(n:Night,now:number,short=false) {
  if(n.phase==='complete')return
  if(n.phase==='ending'){
    if(now>=n.endingAt+n.duration || (n.ending==='quiet' && now>=n.end))
      n.phase=n.ending==='quiet' && now<n.end?'suspended':'complete'
    return
  }
  if(n.phase==='suspended'){if(now>=n.end)n.phase='complete';return}
  const idleAt=n.lastActivity+n.settings.idleMinutes*60000
  if(now>=n.end || (n.settings.idle && now>=idleAt+grace)){
    n.ending=now>=n.end?'dawn':'quiet'
    n.phase='ending';n.endingAt=now;n.duration=short?450:8000
  } else if(n.settings.idle && now>=idleAt)n.phase='check'
}
export function wake(n:Night,now:number) {
  if(now<n.start || now>=n.end || !['suspended','check'].includes(n.phase))return false
  n.phase='active';n.ending=null;n.endingAt=0;n.lastActivity=now
  return true
}
