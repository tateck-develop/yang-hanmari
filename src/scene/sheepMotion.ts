import { Application, Assets, Container, Sprite, type Texture } from 'pixi.js'
import type { appearance, Behavior, Personality } from '../core/sheep/population'
import bodyUrl from '../assets/motion/body.webp'
import faceUrl from '../assets/motion/face.webp'
import blinkUrl from '../assets/motion/blink.webp'
import earUrl from '../assets/motion/ear.webp'
import legUrl from '../assets/motion/leg.webp'
import tailUrl from '../assets/motion/tail.webp'

export const poses = { idle: '호흡', walk: '걷기', sit: '앉기', rest: '눕기', sleep: '잠들기' } as const
export type Pose = keyof typeof poses

// Cumulative percentages for a blink, an ear flick, or a nod.
const reactionThresholds:Record<Personality,[number,number]>={
  느긋함:[45,70], 호기심:[20,65], 소심함:[55,90],
  사교적:[25,65], 졸림:[65,80], 활발함:[15,65],
}
const reactionMs={blink:240,ear:460,nod:620}

// Ground-relative key poses. Legs retract into the fleece as the weight settles.
const posture = {
  idle:  [0, 0, 0, 0],
  walk:  [0, 0, 0, 0],
  sit:   [15, 4, 0.13, 0.68],
  rest:  [27, 32, -0.03, 1],
  sleep: [27, 47, -0.03, 1],
  stretch: [3,-8,0.065,0.15],
  hop: [-8,-8,-0.03,0.12],
} satisfies Record<Behavior, number[]>

export async function loadSheepFactory() {
  const urls = [bodyUrl, faceUrl, blinkUrl, earUrl, legUrl, tailUrl]
  const textures = await Promise.all(urls.map(url => Assets.load<Texture>(url)))
  return (look?: ReturnType<typeof appearance>) => assembleRig(textures,look)
}

export async function createSheepRig() {
  return (await loadSheepFactory())()
}

function assembleRig(textures: Texture[], look?: ReturnType<typeof appearance>) {
  const [wool, awake, closed, ear, hoof, tuft] = textures
  const sheep = new Container()
  function piece(texture: Texture, width: number, height: number, parent = sheep) {
    const sprite = new Sprite(texture)
    sprite.anchor.set(0.5)
    sprite.setSize(width, height)
    parent.addChild(sprite)
    return sprite
  }
  const legs = [-51, 38, -37, 54].map((_, i) => {
    const leg = piece(hoof, 21, 42)
    leg.anchor.y = 0.12
    if (i < 2) leg.tint = 0xcabbb2
    return leg
  })
  const tail = piece(tuft, 35, 32)
  const body = piece(wool, 172, 128)
  const head = new Container()
  sheep.addChild(head)
  const farEar = piece(ear, 26, 38, head)
  farEar.scale.x *= -1
  farEar.position.set(-46, 0)
  const face = piece(awake, 111, 95, head)
  const nearEar = piece(ear, 28, 41, head)
  nearEar.anchor.set(0.35, 0.08)
  nearEar.position.set(27, -12)
  if (look) {
    body.width *= look.breadth
    face.scale.set(face.scale.x*look.cheek,face.scale.y*look.cheek)
    nearEar.height *= look.ear
    farEar.height *= look.ear
    body.tint = tail.tint = face.tint = look.fleece
  }

  let pose: Behavior = 'idle'
  let elapsed = look?.phase ?? 0
  let phase = elapsed
  let stride = 0
  let blinkUntil = 0
  let reaction:{kind:keyof typeof reactionMs; start:number}|undefined
  const current: number[] = [...posture.idle]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(dt: number, minimal = reduced.matches) {
    elapsed += dt
    const blend = 1 - Math.exp(-dt * (minimal ? 22 : 6))
    const target = posture[pose]
    current.forEach((v, i) => { current[i] = v + (target[i] - v) * blend })
    const [bodyDrop, headDrop, tilt, fold] = current
    stride += ((pose === 'walk' || pose === 'hop' ? 1 : 0) - stride) * blend
    phase += dt * (minimal ? 3 : 5.6)
    const swing = Math.sin(phase) * stride * (minimal ? 0.35 : 1)
    const breath = Math.sin(elapsed * 2) * (minimal ? 0 : 1)
    body.position.set(9, -78 + bodyDrop - breath)
    body.height = 128 + 3 * breath - 7 * fold
    body.rotation = tilt
    head.position.set(-43 - fold * 4, -105 + headDrop - breath * 0.4)
    head.rotation = -0.09 - 0.12 * fold
    const period = look?.blinkPeriod ?? 4.3
    face.texture = pose === 'sleep' || elapsed < blinkUntil || elapsed % period > period-0.18 ? closed : awake
    sheep.pivot.y += ((pose === 'hop' && !minimal ? Math.abs(Math.sin(phase))*13 : 0)-sheep.pivot.y)*blend
    nearEar.rotation = 0.08 * stride * Math.sin(phase - 0.5) + 0.05 * breath
    tail.position.set(86, -83 + bodyDrop + tilt * 70)
    tail.rotation = 0.1 * stride * Math.sin(phase - 0.8) + 0.04 * breath
    if(reaction){
      const t=(performance.now()-reaction.start)/reactionMs[reaction.kind]
      if(t>=1)reaction=undefined
      else if(reaction.kind==='blink' || minimal){face.texture=closed}
      else {
        const lift=Math.sin(Math.PI*t)
        if(reaction.kind==='ear' || pose==='sleep')nearEar.rotation-=lift*(pose==='sleep'?.16:.45)
        else {head.y+=6*lift;head.rotation-=.13*lift;nearEar.rotation+=.18*lift}
      }
    }
    legs.forEach((leg, i) => {
      const side = i === 0 || i === 3 ? 1 : -1
      leg.position.set([-51, 38, -37, 54][i], -37 - (i < 2 ? 5 : 0) + 23 * fold)
      leg.rotation = side * swing * 0.49 + (i % 2 ? -1 : 1) * fold * 0.9
      leg.height = 42 - fold * 21
    })
  }
  draw(0)
  return {
    sheep, draw,
    setPose(value: Behavior) { pose = value },
    blink() { blinkUntil = elapsed + 0.24 },
    react(personality:Personality,behavior:Behavior,minimal=reduced.matches){
      const [blink,ear]=reactionThresholds[personality], roll=Math.random()*100
      const kind=minimal?'blink':behavior==='sleep'?'ear':roll<blink?'blink':roll<ear?'ear':'nod'
      reaction={kind,start:performance.now()}
      draw(0,minimal)
    },
    setVisible(visible: boolean) { sheep.visible = visible },
  }
}

export async function createSheepMotion() {
  const rig = await createSheepRig()
  const app = new Application()
  await app.init({ width: 480, height: 300, backgroundAlpha: 0, antialias: true,
    resolution: Math.min(devicePixelRatio, 2), preference: 'webgl', autoStart: false })
  app.stage.addChild(rig.sheep)
  rig.sheep.position.set(240, 242)
  rig.sheep.scale.set(1.2)
  app.ticker.add(ticker => rig.draw(Math.min(ticker.deltaMS, 50) / 1000))
  const visibility = () => { if (document.hidden) app.stop(); else app.start() }
  document.addEventListener('visibilitychange', visibility)
  visibility()
  return {
    canvas: app.canvas,
    ...rig,
    destroy() {
      document.removeEventListener('visibilitychange', visibility)
      app.destroy(true, { children: true })
    },
  }
}
