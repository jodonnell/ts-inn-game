import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from "three"
import { LAYERS, type Layer } from "./mason"

/*
 * What covers the town's streets, walls and roofs. Each pattern is painted here, without
 * pictures from outside, and goes on over its edges. Red is how light it is, green how much
 * it leans to another tint, blue how low it lies, for water to stand there, and alpha its
 * gloss.
 */

export const SIZE = 256
/** How many tiles each covers, both ways. */
export const COVERS = 4

const hash = (x: number, y: number, seed = 0) => {
  let bits = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ (seed * 69069)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 2 ** 32
}
const smooth = (t: number) => t * t * (3 - 2 * t)
const within = (value: number) => Math.min(1, Math.max(0, value))
const step = (from: number, to: number, value: number) =>
  smooth(within((value - from) / (to - from)))

/** Soft noise from 0 to 1 that repeats after `cells`. */
const noise = (u: number, v: number, cells: number, seed = 0) => {
  const [x, y] = [u * cells, v * cells]
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [smooth(x - ix), smooth(y - iy)]
  const at = (dx: number, dy: number) =>
    hash((ix + dx) % cells, (iy + dy) % cells, seed)
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx
  const low = at(0, 1) + (at(1, 1) - at(0, 1)) * fx
  return top + (low - top) * fy
}

type Texel = readonly [light: number, lean: number, low: number, gloss: number]
/** Stones in rows, each row moved by half a stone. */
const laid = (
  u: number,
  v: number,
  {
    columns,
    rows,
    gap,
    round,
    shift = 0.5,
    seed = 0,
  }: Readonly<{
    columns: number
    rows: number
    gap: number
    round: number
    shift?: number
    seed?: number
  }>,
) => {
  const row = Math.floor(v * rows)
  const across = u * columns + (row % 2) * shift
  const column = Math.floor(across) % columns
  const [x, y] = [(across % 1) - 0.5, ((v * rows) % 1) - 0.5]
  const tall = columns / rows
  // How far it is to the edge of the stone, whose corners are round
  const [dx, dy] = [
    Math.max(0, Math.abs(x) - 0.5 + gap + round),
    Math.max(0, Math.abs(y) * tall - 0.5 * tall + gap + round),
  ]
  const out = Math.hypot(dx, dy) - round
  return { own: hash(column, row, seed), in: step(0.03, -0.05, out), x, y }
}

const PAINTERS: Readonly<Record<Layer, (u: number, v: number) => Texel>> = {
  plain: () => [1, 0, 0, 1],
  cobbles(u, v) {
    const wave = 0.008 * Math.sin(u * 2 * Math.PI * 2)
    const stone = laid(u, (v + wave + 1) % 1, {
      ...{ columns: 14, rows: 20, gap: 0.05, round: 0.24, seed: 3 },
    })
    const dome = 1 - 0.9 * (stone.x ** 2 + stone.y ** 2)
    const light = (0.72 + 0.4 * stone.own) * dome
    const at = 0.36 + (light - 0.36) * stone.in
    return [at, stone.own * stone.in, 1 - stone.in * 0.7 * dome, stone.in]
  },
  slabs(u, v) {
    const stone = laid(u, v, { columns: 4, rows: 6, gap: 0.012, round: 0.03 })
    const fine = noise(u, v, 64, 5) * 0.12 + noise(u, v, 12, 6) * 0.14
    const light = 0.8 + stone.own * 0.16 + fine - 0.12
    return [
      0.45 + (light - 0.45) * stone.in,
      stone.own * 0.7,
      1 - stone.in * 0.55,
      0.7 * stone.in,
    ]
  },
  asphalt(u, v) {
    const fine = noise(u, v, 128, 1) * 0.3 + noise(u, v, 60, 2) * 0.16
    const crack = Math.abs(noise(u, v, 6, 9) - 0.5)
    const split = step(0.0, 0.012, crack)
    const patch = step(0.62, 0.64, noise(u, v, 5, 4)) * 0.12
    return [
      (0.74 + fine - patch) * (0.7 + 0.3 * split),
      patch * 3,
      0.55 + noise(u, v, 9, 7) * 0.4,
      0.8,
    ]
  },
  brick(u, v) {
    const stone = laid(u, v, { columns: 12, rows: 30, gap: 0.035, round: 0.03 })
    const light = 0.76 + stone.own * 0.34 + noise(u, v, 64, 3) * 0.08
    return [1.06 + (light - 1.06) * stone.in, stone.own * stone.in, 0, 0.1]
  },
  plaster(u, v) {
    const stain = noise(u, v, 7, 2) * 0.12 + noise(u, v, 40, 3) * 0.07
    return [0.92 + stain - 0.09, noise(u, v, 4, 8) * 0.5, 0, 0]
  },
  roof(u, v) {
    const tile = laid(u, v, { columns: 14, rows: 14, gap: 0.02, round: 0.2 })
    const shade = 0.62 + 0.42 * (0.5 - tile.y)
    return [
      shade * (0.8 + 0.3 * tile.own) * (0.65 + 0.35 * tile.in),
      tile.own,
      0,
      0.7,
    ]
  },
  planks(u, v) {
    const board = laid(u, v, { columns: 2, rows: 14, gap: 0.008, round: 0.01 })
    const grain = noise(u * 0.999, v, 8, 4) * 0.1
    const line = noise((u * 0.25) % 1, v, 128, 5) * 0.2
    return [
      (0.74 + board.own * 0.26 + grain + line - 0.1) * (0.5 + 0.5 * board.in),
      board.own,
      1 - board.in,
      0.5,
    ]
  },
  grass(u, v) {
    const blade = noise(u, v, 90, 1) * 0.42 + noise(u, v, 40, 2) * 0.25
    return [0.62 + blade, noise(u, v, 9, 3), 0.25, 0]
  },
  tiles(u, v) {
    const stone = laid(u, v, {
      ...{ columns: 8, rows: 8, gap: 0.02, round: 0.02, shift: 0 },
    })
    const isDark = (Math.floor(u * 8) + Math.floor(v * 8)) % 2 === 1
    const light = (isDark ? 0.62 : 1) + stone.own * 0.06
    return [0.5 + (light - 0.5) * stone.in, isDark ? 1 : 0, 0, stone.in]
  },
  gravel(u, v) {
    const stones = noise(u, v, 100, 1) * 0.35 + noise(u, v, 52, 2) * 0.28
    return [
      0.6 + stones,
      noise(u, v, 14, 3),
      0.4 + noise(u, v, 8, 4) * 0.5,
      0.2,
    ]
  },
  carpet(u, v) {
    const [x, y] = [(u * 8) % 1, (v * 8) % 1]
    const far = Math.abs(x - 0.5) + Math.abs(y - 0.5)
    const line = step(0.05, 0.02, Math.abs(far - 0.34)) + step(0.1, 0.06, far)
    const pile = noise(u, v, 128, 1) * 0.12
    return [0.86 + pile - 0.06 + line * 0.3, within(line), 0, 0]
  },
  needles(u, v) {
    // Short strokes both ways across each other, lit and in shade, in tufts
    const one = noise((u + v) % 1, (u - v + 1) % 1, 14, 1)
    const strokes = Math.max(
      noise((u + v) % 1, (v * 2) % 1, 64, 2) * noise(u, v, 90, 3),
      noise((u - v + 1) % 1, (u * 2) % 1, 64, 4) * noise(u, v, 90, 5),
    )
    // Boughs end where there are no strokes. No gloss: it says something else for these.
    return [
      ...([
        0.58 + one * 0.22 + strokes * 0.75,
        noise(u, v, 11, 6) * 0.8,
      ] as const),
      ...([step(0.12, 0.5, strokes), 0] as const),
    ]
  },
  bark(u, v) {
    // Plates that go up the trunk, with dark between them
    const across = (u + noise(u, v, 8, 1) * 0.03 + 1) % 1
    const plate = noise(across, (v * 0.25) % 1, 64, 2)
    const split = step(0.22, 0.5, plate)
    return [0.42 + split * 0.5 + noise(u, v, 100, 3) * 0.2, plate, 0, 0]
  },
  worn(u, v) {
    // Where it is low it goes first: in patches, and grain by grain
    const low = noise(u, v, 24, 7) * 0.45 + noise(u, v, 110, 8) * 0.55
    const light = 0.86 + noise(u, v, 60, 9) * 0.22
    return [light, noise(u, v, 9, 10) * 0.6, step(0.15, 0.85, low), 1]
  },
}

/** Paints them bit by bit: each call goes on for a while, and says whether all is done. */
export const createTownPatterns = () => {
  const pixels = new Uint8Array(SIZE * SIZE * 4 * LAYERS.length)
  const texture = new DataArrayTexture(pixels, SIZE, SIZE, LAYERS.length)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  return {
    texture,
    *paint() {
      for (const [layer, name] of LAYERS.entries()) {
        const painter = PAINTERS[name]
        for (let y = 0; y < SIZE; y += 1) {
          let at = (layer * SIZE + y) * SIZE * 4
          for (let x = 0; x < SIZE; x += 1) {
            const texel = painter(x / SIZE, y / SIZE)
            for (let by = 0; by < 4; by += 1)
              // As light as twice over, for some of it to be lighter than its colour
              pixels[at++] = Math.min(255, Math.max(0, texel[by] * 180))
          }
          if (y % 16 === 15) yield
        }
      }
      texture.needsUpdate = true
    },
  }
}
