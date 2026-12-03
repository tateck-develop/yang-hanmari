import { Application, Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { loadSheepFactory } from '../sheepMotion'
import { createFlock } from './flock'
import { FieldCamera, landmarks, walkable, WORLD } from './world'
import { fieldInput } from './input'

const urls = import.meta.glob<string>('../../assets/field/*.webp', { eager: true, query: '?url', import: 'default' })

function lightTexture() {
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 96
  const ctx = bitmap.getContext('2d')!
  const gradient = ctx.createRadialGradient(48,48,0,48,48,48)
  gradient.addColorStop(0, '#fff2bc')
  gradient.addColorStop(0.18, '#ffdd9180')
  gradient.addColorStop(1, '#ffe6a000')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,96,96)
  return Texture.from(bitmap)
}

export async function createField(host: HTMLElement, minimal: () => boolean, populationMode = false) {
  const textures = new Map(await Promise.all(Object.entries(urls).map(async ([path,url]) =>
    [path.split('/').pop()!.replace('.webp',''), await Assets.load<Texture>(url)] as const)))
  const makeRig = await loadSheepFactory()
  const rigs = populationMode ? [] : [makeRig(),makeRig()]
  const app = new Application()
  await app.init({ preference: 'webgl', resolution: Math.min(devicePixelRatio, 2), autoDensity: true,
    antialias: false, autoStart: false, width: host.clientWidth, height: host.clientHeight })
  const canvas = app.canvas
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label','밤 들판. 드래그하거나 방향키로 둘러보세요.')
  const camera = new FieldCamera()
  const sky = new Container(), hills = new Container(), ground = new Container()
  const scenery = new Container()
  const actors = new Container(), foreground = new Container(), overlay = new Container()
  scenery.sortableChildren = true
  actors.sortableChildren = true
  ground.addChild(scenery, actors, foreground)
  app.stage.addChild(sky, hills, ground, overlay)
  function sprite(parent: Container, name: string, x: number, y: number, width: number, ax = 0.5, ay = 1) {
    const item = new Sprite(textures.get(name))
    item.anchor.set(ax, ay)
    item.scale.set(width / item.texture.width)
    item.position.set(x,y)
    parent.addChild(item)
    return item
  }
  sprite(sky,'sky',0,0,WORLD.width,0,0)
  // Skip transparent rows above the hill and grass silhouettes during compositing.
  const cropped: Texture[] = []
  for (const [name,top] of [['hills',470],['grass',610]] as const) {
    const source = textures.get(name)!.source
    const texture = new Texture({source,frame:new Rectangle(0,top,WORLD.width,WORLD.height-top)})
    textures.set(name,texture)
    cropped.push(texture)
  }
  sprite(hills,'hills',0,470,WORLD.width,0,0)
  const grass = sprite(scenery,'grass',0,610,WORLD.width,0,0)
  grass.tint = 0xc0d9d9
  const glow = lightTexture()
  function light(parent: Container, x: number, y: number, size: number) {
    const s = new Sprite(glow)
    s.anchor.set(0.5)
    s.setSize(size,size)
    s.position.set(x,y)
    parent.addChild(s)
    return s
  }
  const moonGlow = light(sky,862,308,130)
  sprite(sky,'moon',862,308,79,0.5,0.5)
  const clouds = [[413,426,210],[721,425,81],[1075,452,197],[42,385,170],[1380,492,185]].map(
    ([x,y,w]) => ({x, node:sprite(sky,'cloud',x,y,w)}))
  clouds.forEach(({node},i) => { node.alpha = i % 2 ? 0.72 : 0.86; if (i % 2) node.scale.x *= -1 })
  const meteor = new Graphics().moveTo(32,-17).lineTo(0,0).stroke({ width: 2, color: 0xffe7b9 })
    .circle(0,0,3).fill(0xffeac1)
  sky.addChild(meteor)
  for (const [name, prop] of Object.entries(landmarks)) {
    const s = sprite(scenery,name,prop.x,prop.y,prop.width)
    s.zIndex = prop.y
  }
  const lamp = light(scenery,landmarks.lantern.x + 11,landmarks.lantern.y - 49,70)
  lamp.zIndex = landmarks.lantern.y + 1
  const water = new Graphics()
  for (const [x,y,w] of [[-45,-4,22],[12,5,33],[37,-11,15]]) {
    water.ellipse(x,y,w,1.1).fill(0xf7e4c9)
  }
  water.position.set(landmarks.pond.x,landmarks.pond.y - 36)
  water.zIndex = landmarks.pond.y + 1
  scenery.addChild(water)
  const plants = [
    { x: 534, y: 937, width: 75, foreground: false },
    { x: 937, y: 998, width: 148, foreground: true },
    { x: 1055, y: 802, width: 48, foreground: false },
    { x: 368, y: 834, width: 62, foreground: false },
    { x: 1227, y: 963, width: 130, foreground: true },
    { x: 681, y: 838, width: 33, foreground: false },
  ].map(plant => {
    const item = sprite(plant.foreground ? foreground : scenery, 'flowers', plant.x, plant.y, plant.width)
    item.zIndex = plant.y
    return item
  })
  const flies = [[661,754],[835,819],[902,910],[1042,785],[453,851],[753,928]]
    .map(([x,y]) => {
      const node = light(scenery,x,y,12)
      node.zIndex = WORLD.height
      return {x,y,node}
    })
  const sheep = rigs.map((rig,i) => {
    const x = i ? 825 : 752, y = i ? 777 : 833
    rig.sheep.position.set(x,y)
    const scale = i ? 0.34 : 0.48
    rig.sheep.scale.set(scale)
    rig.sheep.zIndex = y
    actors.addChild(rig.sheep)
    rig.setPose(i ? 'idle' : 'walk')
    return {rig,scale,direction:-1}
  })
  const culled = [...scenery.children.filter(item => item !== grass), ...actors.children, ...foreground.children]
  const flock = populationMode ? createFlock(actors,camera,makeRig) : undefined
  function point(e:PointerEvent) {
    if(e.buttons || e.pointerType==='touch') {flock?.interest(); return}
    const rect=canvas.getBoundingClientRect()
    flock?.interest({x:camera.x+(e.clientX-rect.left-camera.width/2)/camera.scale,
      y:camera.y+(e.clientY-rect.top-camera.height/2)/camera.scale})
  }
  const leave = () => flock?.interest()
  if(flock) {canvas.addEventListener('pointermove',point);canvas.addEventListener('pointerleave',leave)}
  let time = 0, meteorTime = 140
  let nextMeteor = 100
  let wasMinimal = false
  function paint(dt: number) {
    const still = minimal()
    if (!still) {
      time += dt
      meteorTime += dt
      nextMeteor -= dt
      if (nextMeteor <= 0) { meteorTime = 0; nextMeteor = 90 + Math.random() * 210 }
    }
    const wave = (seconds: number, offset = 0) => Math.sin(time * Math.PI * 2 / seconds + offset)
    clouds.forEach(({x,node},i) => { node.x = x + 29 * wave(160, i) })
    moonGlow.alpha = 0.24 + 0.05 * wave(20)
    lamp.alpha = 0.30 + 0.10 * wave(6)
    water.alpha = 0.23 + 0.09 * wave(8)
    water.scale.x = 1 + 0.12 * wave(8)
    plants.forEach((p,i) => { p.rotation = 0.035 * wave(9,i) })
    flies.forEach(({x,y,node},i) => {
      node.position.set(x + 9 * wave(11,i), y + 5 * wave(7,i))
      node.alpha = 0.48 + 0.4 * wave(5+i,i)
    })
    meteor.visible = !still && meteorTime < 2.7
    if (meteor.visible) {
      meteor.position.set(854 - 52 * meteorTime, 320 + 29 * meteorTime)
      meteor.alpha = Math.sin(Math.PI * meteorTime / 2.7)
    }
    sheep.forEach((animal,i) => {
      const s = animal.rig.sheep
      if (!i && !still) {
        const next = s.x + animal.direction * dt * 17
        if (next < 609 || next > 960 || !walkable(next,s.y)) animal.direction *= -1
        else s.x = next
        s.scale.x = -animal.direction * animal.scale
      }
      animal.rig.setPose(!i && !still ? 'walk' : 'idle')
      animal.rig.draw(still ? (wasMinimal ? 0 : 1) : dt, still)
    })
    wasMinimal = still
    flock?.update(dt,still)
    for (const [layer,depth] of [[sky,0.35],[hills,0.68],[ground,1]] as const) {
      const factor = still ? 1 : depth
      layer.scale.set(camera.scale)
      layer.position.set(camera.width/2 - (780 + (camera.x-780)*factor)*camera.scale,
        camera.height/2 - (555 + (camera.y-555)*factor)*camera.scale)
    }
    // Backplates cover the world. Cull individual props and rigs outside the camera.
    for (const item of culled) {
      item.renderable = Math.abs(item.x-camera.x) <= camera.width/(2*camera.scale)+250
        && Math.abs(item.y-camera.y) <= camera.height/(2*camera.scale)+260
    }
  }
  function repaint() { paint(0); app.render() }
  function resize() {
    const {clientWidth:w,clientHeight:h} = host
    if (!w || !h) return
    camera.resize(w,h)
    app.renderer.resize(w,h,Math.min(devicePixelRatio,2))
    repaint()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  const detach = fieldInput(canvas,camera,repaint)
  const visibility = () => {
    flock?.visibility(document.hidden)
    if (document.hidden) app.stop(); else app.start()
  }
  app.ticker.add(ticker => paint(Math.min(ticker.deltaMS,50)/1000))
  document.addEventListener('visibilitychange',visibility)
  resize()
  visibility()
  return {
    canvas, repaint, flock,
    previewMeteor() { meteorTime = 0 },
    destroy() {
      observer.disconnect()
      detach()
      canvas.removeEventListener('pointermove',point)
      canvas.removeEventListener('pointerleave',leave)
      flock?.destroy()
      document.removeEventListener('visibilitychange',visibility)
      app.destroy(true,{children:true})
      glow.destroy(true)
      for(const texture of cropped) texture.destroy(false)
    },
  }
}
