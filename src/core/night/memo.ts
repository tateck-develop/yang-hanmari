export interface Star {memoId:string;x:number;y:number;size?:number}
export interface Memo {id:string;sessionId:string;text:string;createdAt:number;updatedAt:number;star:Star}
export type MemoChange={id:string;memo?:Memo}
export interface SkyBounds {left:number;right:number;top:number;bottom:number}

export function placeStar(id:string,stars:Star[], bounds?:SkyBounds, random=Math.random):Star{
  const left=Math.max(60,bounds?.left??620),right=Math.min(1476,bounds?.right??940)
  const top=Math.max(95,bounds?.top??220),bottom=Math.min(385,bounds?.bottom??370)
  let best={x:780,y:330}, bestGap=-Infinity
  for(let i=0;i<48;i++){
    const x=left<right?left+random()*(right-left):600+random()*360
    const y=top<bottom?top+random()*(bottom-top):210+random()*155
    let gap=Math.hypot(x-862,y-308)-66
    for(const [cx,cy,w] of [[413,426,125],[721,425,65],[1075,452,120],[42,385,105],[1380,492,115]]){
      gap=Math.min(gap,Math.hypot(Math.max(0,Math.abs(x-cx)-w),y-(cy-16))-36)
    }
    for(const star of stars)gap=Math.min(gap,Math.hypot(x-star.x,y-star.y))
    if(gap>bestGap){best={x,y};bestGap=gap}
    if(gap>=52)break
  }
  return {...best,memoId:id,size:4+random()*2}
}
