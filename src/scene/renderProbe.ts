import { Application, Graphics } from 'pixi.js'

export async function createRenderProbe(host: HTMLElement) {
  const style = getComputedStyle(host)
  const color = (token: string) => style.getPropertyValue(token).trim()
  const app = new Application()
  await app.init({
    width: 320,
    height: 128,
    preference: 'webgl',
    background: color('--night-midnight'),
    autoStart: false,
    resolution: Math.min(window.devicePixelRatio, 2),
  })

  try {
    const swatches = new Graphics()
    for (const [i, token] of ['--night-blue', '--meadow', '--moon-cream'].entries()) {
      swatches.rect(44 + i * 84, 32, 64, 64).fill(color(token))
    }
    app.stage.addChild(swatches)
    app.render()
    return {
      canvas: app.canvas,
      destroy: () => app.destroy(true, { children: true }),
    }
  } catch (error) {
    app.destroy(true, { children: true })
    throw error
  }
}
