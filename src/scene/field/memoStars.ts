import {Container,Graphics} from 'pixi.js'
import type {Star} from '../../core/night/memo'

export function memoStars(sky:Container,initial:Star[]){
  const layer=new Container()
  sky.addChild(layer)
  const nodes=new Map<string,{node:Graphics;age:number}>()
  let previous:Star[]|undefined
  function update(stars:Star[],dt:number,still:boolean,opacity:number){
    if(previous!==stars){
      const ids=new Set(stars.map(s=>s.memoId))
      for(const [id,{node}] of nodes)if(!ids.has(id)){node.destroy();nodes.delete(id)}
      for(const s of stars){
        if(nodes.has(s.memoId))continue
        const r=s.size??5
        const node=new Graphics().circle(0,0,r*1.8).fill({color:0xffdb90,alpha:.12})
          .poly([0,-r*1.3,r*.32,-r*.34,r,0,r*.32,r*.34,0,r*1.3,-r*.32,r*.34,-r,0,-r*.32,-r*.34]).fill(0xffe8ac)
        node.position.set(s.x,s.y);layer.addChild(node)
        nodes.set(s.memoId,{node,age:stars===initial?1:0})
      }
      previous=stars
    }
    layer.alpha=opacity
    for(const entry of nodes.values()){
      if(entry.age===1 && entry.node.alpha===1)continue
      entry.age=still?1:Math.min(1,entry.age+dt)
      entry.node.alpha=entry.age
    }
  }
  function pick(x:number,y:number){
    const p=sky.toLocal({x,y})
    let distance=(22/sky.scale.x)**2, closest:string|undefined
    for(const [id,{node}] of nodes){
      const d=(p.x-node.x)**2+(p.y-node.y)**2
      if(d<=distance){closest=id;distance=d}
    }
    return closest
  }
  return {update,pick}
}
