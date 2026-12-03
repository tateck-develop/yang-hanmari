export const WORLD = { width: 1536, height: 1024 }
export const landmarks = {
  pond: { x: 906, y: 897, width: 232 },
  tree: { x: 944, y: 723, width: 205 },
  fence: { x: 593, y: 731, width: 164 },
  lantern: { x: 693, y: 720, width: 60 },
}
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export class FieldCamera {
  x = 780
  y = 555
  scale = 1
  width = 1
  height = 1

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.scale = Math.max(width / 1300, height / 830, 0.72)
    this.pan(0, 0)
  }

  pan(dx: number, dy: number) {
    const halfW = this.width / (2 * this.scale)
    const halfH = this.height / (2 * this.scale)
    this.x = clamp(this.x + dx / this.scale, halfW, WORLD.width - halfW)
    this.y = clamp(this.y + dy / this.scale, halfH, WORLD.height - halfH)
  }
}

// Ground footprints include clearance for the hooves. Sprite tops may overlap.
export function walkable(x: number, y: number) {
  const { pond, tree, fence, lantern } = landmarks
  if (x < 75 || x > WORLD.width - 75 || y < 735 || y > 985) return false
  if (((x - pond.x) / 146) ** 2 + ((y - pond.y + 53) / 65) ** 2 < 1) return false
  if (Math.abs(x - tree.x) < 46 && Math.abs(y - tree.y) < 23) return false
  if (Math.abs(x - fence.x) < 99 && Math.abs(y - fence.y) < 18) return false
  return Math.abs(x - lantern.x) > 29 || Math.abs(y - lantern.y) > 19
}
