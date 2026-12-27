import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from "three"
import { CHANNELS, LAYERS, MOST_GLOW, type Channel, type Vec } from "./mason"

/* All that is written in the town, on one picture, and drawn at once. */

export type Written = Readonly<{ en: string; es: string }>
export type Sign = Readonly<{
  /** Lines are parted by |. */
  text: Written
  /** Of the letters, and of the board, unless there is none, as with neon. */
  ink: string
  board?: string
  /** A line around it. */
  rim?: string
  font?: keyof typeof FONTS
  glow?: number
  channel?: Channel
  /** Round corners, from 0 to 1. */
  round?: number
  /** Not painted, but bent of glass tubes: see neonTubes.ts. Has one line only. */
  isBent?: true
}>

const FONTS = {
  shop: "700 {}px Georgia, 'Times New Roman', serif",
  plain: "700 {}px 'Trebuchet MS', Verdana, sans-serif",
  neon: "italic 700 {}px 'Brush Script MT', 'Segoe Script', Georgia, cursive",
  hand: "700 {}px 'Comic Sans MS', 'Chalkboard SE', 'Segoe Print', cursive",
  grand: "700 {}px Didot, 'Bodoni MT', 'Playfair Display', Georgia, serif",
  wide: "900 {}px Impact, 'Arial Black', 'Arial Narrow', sans-serif",
} as const

const SIZE = 2048
/** How many pixels a tile has. */
const SHARP = 96

const drawSign = (
  c: CanvasRenderingContext2D,
  { text, ink, board, rim, font = "shop", glow = 0, round = 0.12 }: Sign,
  locale: "en" | "es",
  [x, y, width, height]: readonly [number, number, number, number],
) => {
  c.save()
  c.translate(x, y)
  const corner = Math.min(width, height) * round
  if (board) {
    c.fillStyle = board
    c.beginPath()
    c.roundRect(0, 0, width, height, corner)
    c.fill()
  }
  if (rim) {
    c.strokeStyle = rim
    c.lineWidth = Math.max(2, height * 0.05)
    c.beginPath()
    const e = c.lineWidth
    c.roundRect(e, e, width - 2 * e, height - 2 * e, corner)
    c.stroke()
  }
  const lines = text[locale].split("|")
  let size = (height * (board || rim ? 0.74 : 0.92)) / lines.length
  const inFont = () => (c.font = FONTS[font].replace("{}", size.toFixed(1)))
  inFont()
  const widest = Math.max(...lines.map((line) => c.measureText(line).width))
  const most = width * (board || rim ? 0.86 : 0.94)
  if (widest > most) size *= most / widest
  inFont()
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.fillStyle = ink
  const isNeon = !board && glow > 0
  lines.forEach((line, i) => {
    const at = height / 2 + (i - (lines.length - 1) / 2) * size * 1.06
    if (isNeon) {
      c.lineJoin = "round"
      c.strokeStyle = ink
      c.lineWidth = size * 0.07
      c.strokeText(line, width / 2, at + size * 0.04)
    }
    c.fillText(line, width / 2, at + size * 0.04)
  })
  c.restore()
}

type Placed = Readonly<{
  sign: Sign
  corners: readonly [Vec, Vec, Vec, Vec]
  normal: Vec
  size: readonly [number, number]
  part: number
}>

export const createSigns = (locale: "en" | "es") => {
  const all: Placed[] = []
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = SIZE
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  // The first row of the canvas is where v is 0.
  texture.flipY = false
  let shape: BufferGeometry | null = null
  return {
    texture,
    add: (placed: Placed) => void all.push(placed),
    /** Writes them all, bit by bit. */
    *write() {
      // Without one, as in a browser that is short of memory, the signs stay empty.
      const c = canvas.getContext("2d")
      const places: number[] = []
      const normals: number[] = []
      const tints: number[] = []
      const kinds: number[] = []
      const spots: number[] = []
      const corners: number[] = []
      // The same sign is written once.
      const known = new Map<string, readonly [number, number, number, number]>()
      let [x, y, tall] = [2, 2, 0]
      const sorted = [...all].sort((a, b) => b.size[1] - a.size[1])
      for (const { sign, corners: four, normal, size, part } of sorted) {
        const [width, height] = size.map((each) => Math.round(each * SHARP))
        const key = JSON.stringify([sign, width, height])
        let area = known.get(key)
        if (!area) {
          if (x + width + 2 > SIZE) [x, y, tall] = [2, y + tall + 3, 0]
          area = [x, y, width, height]
          known.set(key, area)
          if (c) drawSign(c, sign, locale, area)
          x += width + 3
          tall = Math.max(tall, height)
          yield
        }
        const [left, top, wide, high] = area
        const first = places.length / 3
        const uv = [
          [left, top + high],
          [left + wide, top + high],
          [left + wide, top],
          [left, top],
        ]
        four.forEach((corner, i) => {
          places.push(...corner)
          normals.push(...normal.map((n) => Math.round(n * 127)), 0)
          tints.push(255, 255, 255, ((sign.glow ?? 0) / MOST_GLOW) * 255)
          kinds.push(
            ...[LAYERS.indexOf("plain"), 0, part],
            CHANNELS[sign.channel ?? "steady"],
          )
          spots.push(uv[i][0] / SIZE, uv[i][1] / SIZE)
        })
        corners.push(first, first + 1, first + 2, first, first + 2, first + 3)
      }
      if (y + tall > SIZE) console.warn("The town has more signs than fit")
      shape = new BufferGeometry()
      const give = (name: string, array: BufferAttribute) =>
        shape!.setAttribute(name, array)
      give("position", new BufferAttribute(new Float32Array(places), 3))
      give("normal", new BufferAttribute(new Int8Array(normals), 4, true))
      give("tint", new BufferAttribute(new Uint8Array(tints), 4, true))
      give("kind", new BufferAttribute(new Uint8Array(kinds), 4))
      give("onSign", new BufferAttribute(new Float32Array(spots), 2))
      shape.setIndex(corners)
      texture.needsUpdate = true
    },
    shape: () => shape,
    dispose() {
      texture.dispose()
      shape?.dispose()
    },
  }
}
export type Signs = ReturnType<typeof createSigns>
