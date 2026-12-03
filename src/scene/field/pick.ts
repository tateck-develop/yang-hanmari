import { Container, Sprite, type PointData, type Texture } from 'pixi.js'

const masks = new WeakMap<Texture,{pixels:Uint8ClampedArray;width:number;height:number}>()

// World sprites use untrimmed WebP textures. Sample the displayed frame in sprite-local coordinates.
export function opaqueAt(node:Container, point:PointData): boolean {
  if (!node.visible || !node.renderable || node.alpha < 0.03) return false
  if (!(node instanceof Sprite)) return node.children.some(child=>opaqueAt(child,point))
  const t=node.texture, p=node.toLocal(point)
  const x=Math.floor(p.x+node.anchor.x*t.orig.width), y=Math.floor(p.y+node.anchor.y*t.orig.height)
  if (x<0 || y<0 || x>=t.orig.width || y>=t.orig.height) return false
  let mask=masks.get(t)
  if (!mask) {
    const canvas=document.createElement('canvas')
    canvas.width=t.orig.width; canvas.height=t.orig.height
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    ctx.drawImage(t.source.resource as CanvasImageSource,0,0,canvas.width,canvas.height)
    mask={width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data}
    masks.set(t,mask)
  }
  return mask.pixels[(y*mask.width+x)*4+3]>=32
}
