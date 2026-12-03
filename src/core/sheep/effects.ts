export const effectNames = ['솜구름 클러스터','드리미 스파클','구름 꼬리 트레일'] as const
export function effectKind(roll:number) { return roll<0.5 ? 0 : roll<0.8 ? 1 : 2 }
export function particleSpecs(kind:number, minimal:boolean) {
  const total=minimal ? 3 : kind===1 ? 14 : 8
  return Array.from({length:total},(_,i)=>{
    const angle=Math.PI*2*i/total+Math.random()*0.4, distance=25+Math.random()*75
    return {spark:kind===1 && i%2===1,x:(Math.random()-.5)*20,y:(Math.random()-.5)*15,
      size:16+Math.random()*32,dx:kind===2?30+i*9:Math.cos(angle)*distance,
      dy:kind===2?-20-i*8:Math.sin(angle)*distance-25,delay:i*.035}
  })
}
export function countWords(n:number) {
  const units=['','한','두','세','네','다섯','여섯','일곱','여덟','아홉']
  const tens=['','열','스물','서른','마흔','쉰','예순','일흔','여든','아흔']
  const word=n===20?'스무':n<100?tens[Math.floor(n/10)]+units[n%10]:String(n)
  return '양 '+word+'마리'
}
