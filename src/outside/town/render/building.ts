import type { Side } from "@/src/outside/town/sim/map/kinds"
import type { Lamp } from "./lampMap"
import type { Channel, Mason, Vec } from "./mason"
import type { Sign } from "./signs"

/* What everything that builds a piece of the town has at hand. */

/** By how many quarters something turns to its left for its front to look there. */
export const TURNS: Readonly<Record<Side, number>> = {
  ...{ south: 0, east: 1, north: 2, west: 3 },
}

/** The same mess for the same number, from 0 to 1. */
export const mess = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
export const pick = <T>(from: readonly T[], seed: number): T =>
  from[Math.floor(mess(seed) * from.length) % from.length]

export const PAINT = {
  ...{ iron: 0x3a3f4c, steel: 0x8d95a5, brass: 0xd9a441, dark: 0x252838 },
  ...{ wood: 0x9a6a3e, oak: 0x7a4e2c, pale: 0xcaa06a, cream: 0xf0e2c4 },
  ...{ red: 0xc8433a, green: 0x4f8a5b, blue: 0x4a78b0, yellow: 0xe9b949 },
  ...{ pink: 0xe08a94, teal: 0x3f9c96, white: 0xf4f0e6, stone: 0x9a97a4 },
  ...{ leaf: 0x4d7f45, bush: 0x35633f, bark: 0x5d4636, rubber: 0x2a2a30 },
} as const
export const COLORFUL = [
  ...[PAINT.red, PAINT.green, PAINT.blue, PAINT.yellow, PAINT.pink],
  ...[PAINT.teal, PAINT.cream],
] as const

export const AMBER = 0xffa23a
export const COLD = 0xb4d8dc
export const WARM = 0xffb765

/** The light of a lamp, from where it is made. */
export type Shine = (
  at: Vec,
  color: number,
  power: number,
  reach: number,
  more?: Readonly<{ channel?: Channel; isUnseen?: boolean }>,
) => void

export type Tools = Readonly<{
  m: Mason
  shine: Shine
  /** Puts something written there: see signs.ts. By its middle, as it is turned now. */
  sign: (
    sign: Sign,
    at: Vec,
    size: readonly [width: number, height: number],
    more?: Readonly<{ faces?: Side | "up"; house?: number; lean?: number }>,
  ) => void
}>

/** Keeps lamps in the town's own places, whatever is turned as they are put. */
export const createShine =
  (to: Lamp[], where: (at: Vec) => Vec): Shine =>
  (at, color, power, reach, { channel = "steady", isUnseen = false } = {}) => {
    const [x, y, z] = where(at)
    to.push({ x, y, z, color, power, reach, channel, isUnseen })
  }
