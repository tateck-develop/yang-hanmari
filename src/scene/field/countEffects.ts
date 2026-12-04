import {Container, Graphics, Text} from 'pixi.js'
import {countWords, effectKind, particleSpecs} from '../../core/sheep/effects'

export function countEffects(parent:Container) {
  const active=new Set<(dt:number)=>boolean>()
  function play(x:number,y:number,n:number,minimal:boolean) {
    const root=new Container()
    parent.addChild(root)
    root.position.set(x,y)
    const kind=effectKind(Math.random())
    const specs=particleSpecs(kind,minimal)
    const dots=specs.map(p=>{
      const g=new Graphics()
      if(p.spark) g.poly([0,-6,1.6,-1.6,6,0,1.6,1.6,0,6,-1.6,1.6,-6,0,-1.6,-1.6]).fill(0xffe2a4)
      else {
        const r=p.size/2
        g.ellipse(0,1,r,r*.72).fill(0xead6c7)
        g.ellipse(0,-1,r,r*.64).ellipse(-r*.32,-r*.38,r*.62,r*.64)
          .ellipse(r*.27,-r*.38,r*.65,r*.67).fill(0xfff1da)
      }
      root.addChild(g)
      return g
    })
    const text=new Text({text:countWords(n),style:{fontFamily:'sans-serif',fontSize:19,fontWeight:'bold',fill:0xfff1da,
      dropShadow:{color:0x514568,alpha:.6,blur:4,distance:1}}})
    text.anchor.set(.5,1);text.y=-32;root.addChild(text)
    let elapsed=0
    active.add(dt=>{
      elapsed+=dt
      dots.forEach((g,i)=>{
        const p=specs[i], t=Math.max(0,Math.min(1,(elapsed-p.delay)/(minimal?.4:p.spark?1.7:1.9)))
        const ease=1-(1-t)**2
        g.position.set(p.x+(minimal?0:p.dx*ease),p.y+(minimal?0:p.dy*ease))
        g.scale.set(minimal?.65:.65-.3*ease)
        g.alpha=t===0?0:Math.min(1,t/.15)*(1-Math.max(0,(t-.7)/.3))
      })
      text.alpha=Math.min(1,elapsed/.25,Math.max(0,(2.4-elapsed)/.6))
      if(elapsed<2.6)return true
      root.destroy({children:true});return false
    })
    return kind
  }
  return {play,update(dt:number){for(const run of active)if(!run(dt))active.delete(run)}}
}
