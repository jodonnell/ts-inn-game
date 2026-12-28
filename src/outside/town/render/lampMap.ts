import {
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  NearestFilter,
  RGBAFormat,
} from "three"
import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { CHANNELS, type Channel } from "./mason"

/*
 * The light of all lamps of the town, worked out once from above, with the shadows of its
 * walls. So a hundred lamps cost no more than reading a picture of them, and light falls out
 * of windows and open doors by itself. Three maps are one below the other: steady light, neon,
 * and lamps that are about to die, as those flicker, each in its own way.
 *
 * A second map has the lamps themselves, with how high they are: they are seen in puddles.
 */

export type Lamp = Readonly<{
  x: number
  y: number
  z: number
  color: number
  /** How bright it is right beneath, and how far it gets, in tiles. */
  power: number
  reach: number
  channel: Channel
  /** It lights, but nothing of it is seen in a puddle. */
  isUnseen?: boolean
}>

/** So many spots a tile has each way. */
export const FINE = 4
export const MAPS = 3
/** Up to so high a lamp can be told apart in a puddle. */
export const HIGHEST = 8
/** From where in a lamp light comes, for the edges of shadows to be soft */
const FROM = [
  [-0.16, -0.1],
  [0.17, 0.02],
  [0, 0.17],
] as const

const textureOf = (data: Uint16Array, width: number, height: number) => {
  const texture = new DataTexture(
    data,
    width,
    height,
    RGBAFormat,
    HalfFloatType,
  )
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  return texture
}

export const createLampMap = (
  size: Readonly<{ width: number; depth: number }>,
  walls: readonly Piece[],
) => {
  const [columns, rows] = [size.width * FINE, size.depth * FINE]
  const blocked = new Uint8Array(columns * rows)
  for (const { x, y, width, depth } of walls) {
    const right = Math.min(columns, Math.ceil((x + width) * FINE - 0.01))
    const bottom = Math.min(rows, Math.ceil((y + depth) * FINE - 0.01))
    for (let row = Math.max(0, Math.floor(y * FINE)); row < bottom; row += 1)
      for (let at = Math.max(0, Math.floor(x * FINE)); at < right; at += 1)
        blocked[row * columns + at] = 1
  }
  const light = new Float32Array(columns * rows * 3 * MAPS)
  const lamps = textureOf(
    new Uint16Array(columns * rows * 4 * MAPS),
    columns,
    rows * MAPS,
  )
  const seen = textureOf(new Uint16Array(columns * rows * 4), columns, rows)
  // Heights of two lamps have no mean.
  seen.magFilter = NearestFilter
  const brightest = new Float32Array(columns * rows)
  /** What is seen of neon, by the spot, and whether it is left out just now. */
  const neonSeen = new Map<number, readonly number[]>()
  let isNeonHidden = false

  /** Whether light gets from one spot of the map to another. */
  const isLit = (fromX: number, fromY: number, toX: number, toY: number) => {
    const steps = Math.ceil(
      Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)),
    )
    const [dx, dy] = [(toX - fromX) / steps, (toY - fromY) / steps]
    // Its own spot counts too, but not that of the lamp, which may hang on a wall.
    for (let i = 1; i < steps; i += 1) {
      const at =
        Math.floor(fromY + dy * i) * columns + Math.floor(fromX + dx * i)
      if (blocked[at]) return false
    }
    return true
  }

  const add = ({ x, y, z, color, power, reach, channel, isUnseen }: Lamp) => {
    const map =
      channel === "neon" || channel === "dying" ? CHANNELS[channel] : 0
    const { r, g, b } = new Color(color)
    const [cx, cz, far] = [x * FINE, z * FINE, reach * FINE]
    const start = map * columns * rows
    const last = Math.min(rows - 1, Math.ceil(cz + far))
    for (let row = Math.max(0, Math.floor(cz - far)); row <= last; row += 1) {
      const end = Math.min(columns - 1, Math.ceil(cx + far))
      for (let at = Math.max(0, Math.floor(cx - far)); at <= end; at += 1) {
        const [px, pz] = [at + 0.5, row + 0.5]
        const away = Math.hypot(px - cx, pz - cz) / FINE
        if (away >= reach || blocked[row * columns + at]) continue
        let share = 0
        for (const [byX, byZ] of FROM)
          if (isLit(cx + byX * FINE, cz + byZ * FINE, px, pz))
            share += 1 / FROM.length
        if (share === 0) continue
        const fades = 1 - (away / reach) ** 2
        const high = Math.max(1, y * 0.75)
        const by = (share * power * fades * fades) / (1 + (away / high) ** 2)
        const to = (start + row * columns + at) * 3
        light[to] += r * by
        light[to + 1] += g * by
        light[to + 2] += b * by
      }
    }
    if (isUnseen) return
    const data = seen.image.data as Uint16Array
    const wide = 0.45 * FINE
    for (let row = Math.floor(cz - wide); row <= cz + wide; row += 1)
      for (let at = Math.floor(cx - wide); at <= cx + wide; at += 1) {
        const near = 1 - Math.hypot(at + 0.5 - cx, row + 0.5 - cz) / (wide + 1)
        const to = row * columns + at
        if (near <= 0 || at < 0 || row < 0 || at >= columns || row >= rows)
          continue
        const bright = near * power
        if (bright <= brightest[to]) continue
        brightest[to] = bright
        const own = [r * bright, g * bright, b * bright, y / HIGHEST].map(
          (each) => DataUtils.toHalfFloat(each),
        )
        data.set(own, to * 4)
        if (channel === "neon") neonSeen.set(to, own)
        else neonSeen.delete(to)
      }
  }

  /** Spots in walls and things take the light beside them, for no edge to be black. */
  const spread = () => {
    for (let map = 0; map < MAPS; map += 1)
      for (let row = 1; row < rows - 1; row += 1)
        for (let at = 1; at < columns - 1; at += 1) {
          const here = row * columns + at
          if (!blocked[here]) continue
          const sum = [0, 0, 0]
          let many = 0
          for (const by of [1, -1, columns, -columns]) {
            if (blocked[here + by]) continue
            many += 1
            const from = (map * columns * rows + here + by) * 3
            for (let i = 0; i < 3; i += 1) sum[i] += light[from + i]
          }
          if (many === 0) continue
          const to = (map * columns * rows + here) * 3
          for (let i = 0; i < 3; i += 1) light[to + i] = (sum[i] / many) * 0.6
        }
  }

  return {
    size,
    lamps,
    seen,
    /** Works it out for all of these and no others, bit by bit. */
    *light(all: readonly Lamp[]) {
      light.fill(0)
      brightest.fill(0)
      seen.image.data!.fill(0)
      neonSeen.clear()
      isNeonHidden = false
      for (const lamp of all) {
        add(lamp)
        yield
      }
      spread()
      yield
      const data = lamps.image.data as Uint16Array
      const many = columns * rows * MAPS
      for (let i = 0; i < many; i += 1) {
        for (let by = 0; by < 3; by += 1)
          data[i * 4 + by] = DataUtils.toHalfFloat(light[i * 3 + by])
        data[i * 4 + 3] = DataUtils.toHalfFloat(1)
        if (i % 40_000 === 0) yield
      }
      lamps.needsUpdate = seen.needsUpdate = true
    },
    /** Whether neon is left out of what is seen in water, as it is off. */
    hideNeon(isHidden: boolean) {
      if (isHidden === isNeonHidden) return
      isNeonHidden = isHidden
      const data = seen.image.data as Uint16Array
      for (const [at, own] of neonSeen)
        data.set(isHidden ? [0, 0, 0, 0] : own, at * 4)
      seen.needsUpdate = true
    },
    /** How light it is somewhere, for tests, and what goes by it. */
    lightAt(x: number, z: number, map = 0) {
      const at =
        map * columns * rows +
        Math.floor(z * FINE) * columns +
        Math.floor(x * FINE)
      return (light[at * 3] + light[at * 3 + 1] + light[at * 3 + 2]) / 3
    },
    dispose() {
      lamps.dispose()
      seen.dispose()
    },
  }
}
export type LampMap = ReturnType<typeof createLampMap>
