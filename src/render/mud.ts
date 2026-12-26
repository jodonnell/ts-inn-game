import type { BufferGeometry } from "three"
import { randomFrom } from "@/src/shared/sim/random"
import type { Rect } from "@/src/sim/world"
import { middleOf } from "./areas"
import { RUG_HEIGHT } from "./rugs"
import {
  cover,
  flat,
  join,
  surface,
  type Area,
  type Corner,
  type Corner3,
} from "@/src/shared/render/shapes"

/*
 * The mud that guests bring in, with the prints of their shoes in it, and the water of a
 * leaking roof.
 */

/**
 * An uneven outline that just fits from -1 to 1 both ways. `wobble` is how far
 * it strays from round.
 */
const splash = (seed: number, wobble: number, count = 48): Corner[] => {
  const random = randomFrom(seed)
  const waves = [2, 3, 5, 7].map((times) => ({
    ...{ times, start: random() * 2 * Math.PI },
    size: (wobble * (0.6 + 0.8 * random())) / Math.sqrt(times),
  }))
  const corners = Array.from({ length: count }, (_, i): Corner => {
    const way = (i / count) * 2 * Math.PI
    const out = waves.reduce(
      (sum, { times, start, size }) =>
        sum + size * Math.sin(times * way + start),
      1,
    )
    return [out * Math.cos(way), out * Math.sin(way)]
  })
  const fit = (which: 0 | 1) => {
    const all = corners.map((corner) => corner[which])
    const [low, high] = [Math.min(...all), Math.max(...all)]
    return (value: number) => (2 * (value - low)) / (high - low) - 1
  }
  const [fitX, fitZ] = [fit(0), fit(1)]
  return corners.map(([x, z]) => [fitX(x), fitZ(z)])
}

/** An outline from -1 to 1 laid over an area, and drawn in by so much. */
const laidOver = (corners: readonly Corner[], area: Area, by = 1): Corner[] => {
  const { x, z } = middleOf(area)
  return corners.map(([right, down]) => [
    x + (right * by * area.width) / 2,
    z + (down * by * area.depth) / 2,
  ])
}

/** What an outline holds, with an edge that rises to this height. */
const pool = (
  corners: readonly Corner[],
  [bottom, top]: readonly [number, number],
  lip: number,
  color: number,
) => {
  const count = corners.length
  const x = corners.reduce((sum, corner) => sum + corner[0], 0) / count
  const z = corners.reduce((sum, corner) => sum + corner[1], 0) / count
  const inner = corners.map(([right, down]): Corner => {
    const out = Math.hypot(right - x, down - z)
    const share = Math.max(0.2, 1 - lip / out)
    return [x + (right - x) * share, z + (down - z) * share]
  })
  return [
    surface(
      ...([count, 1] as const),
      (u, v) => {
        const [right, down] = (v ? inner : corners)[
          (count - Math.round(u * count)) % count
        ]
        return [right, v ? top : bottom, down]
      },
      color,
    ),
    flat(inner, top, color),
  ]
}

/** The sole of a shoe that points east, from -1 to 1, and its heel. */
const SOLE: readonly Corner[] = [
  [-0.2, -0.42],
  [0.1, -0.66],
  [0.5, -0.8],
  [0.82, -0.62],
  [1, -0.1],
  [0.92, 0.42],
  [0.62, 0.72],
  [0.2, 0.62],
  [-0.2, 0.4],
]
const HEEL: readonly Corner[] = [
  [-0.36, -0.46],
  [-0.36, 0.44],
  [-0.68, 0.56],
  [-0.94, 0.36],
  [-1, 0],
  [-0.94, -0.36],
  [-0.68, -0.58],
]

/** How far a puddle of a geyser spreads, in tiles: further than it has to be mopped from. */
const GEYSER = { width: 1.75, depth: 1 }
const WATER = { deep: 0x78b7d6, edge: 0xb4dbea, light: 0xeefaff }

/** A puddle that a geyser has left, around its middle, on top of any rug. */
export const geyserPuddle = () => {
  const { width, depth } = GEYSER
  const area = { x: -width / 2, z: -depth / 2, width, depth }
  const bottom = RUG_HEIGHT + 0.004
  const glint = (x: number, z: number, long: number) =>
    flat(
      [
        [x - long, z],
        [x, z - 0.02],
        [x + long, z],
        [x, z + 0.02],
      ],
      ...([bottom + 0.012, WATER.light] as const),
    )
  return join(
    [
      ...pool(
        laidOver(splash(5, 0.2), area),
        ...([[bottom, bottom + 0.005], 0.02, WATER.edge] as const),
      ),
      ...pool(
        laidOver(splash(5, 0.2), area, 0.88),
        ...([[bottom + 0.005, bottom + 0.009], 0.02, WATER.deep] as const),
      ),
      ...[glint(-0.28, -0.16, 0.16), glint(0.2, 0.12, 0.12)],
    ].map((shape) => cover(shape, "plain", 2)),
  )
}

type Colors = Readonly<{ print: number; smear: number; wet: number }>
const MUD: Colors = { print: 0x9a7440, smear: 0xcfa766, wet: 0xf6e4bc }
/** What snowballs leave: see snowballs.ts in src/sim. */
export const SLUSH: Colors = {
  ...{ print: 0x9fb4c6, smear: 0xdbe7f0, wet: 0xffffff },
}

/**
 * Two muddy footprints in a patch of mud, around its middle, smeared and
 * still wet. They lie on top of any rug.
 */
export const mudPatch = (
  { width, height }: Rect,
  unitsPerTile: number,
  colors = MUD,
) => {
  const size = { width: width / unitsPerTile, depth: height / unitsPerTile }
  const area = { x: -size.width / 2, z: -size.depth / 2, ...size }
  const bottom = RUG_HEIGHT + 0.004
  const wet = (shape: BufferGeometry, gloss: number) =>
    cover(shape, "plain", gloss)
  const part = ([x, z, w, d]: readonly [
    number,
    number,
    number,
    number,
  ]): Area => ({
    ...{ x: area.x + x * size.width, z: area.z + z * size.depth },
    ...{ width: w * size.width, depth: d * size.depth },
  })
  const foot = (x: number, z: number, turn: number) =>
    [SOLE, HEEL].flatMap((outline) =>
      pool(
        outline.toReversed().map(([right, down]): Corner => {
          const [long, wide] = [right * 0.19, down * 0.105]
          return [
            x + long * Math.cos(turn) - wide * Math.sin(turn),
            z + long * Math.sin(turn) + wide * Math.cos(turn),
          ]
        }),
        ...([[bottom + 0.006, bottom + 0.018], 0.012, colors.print] as const),
      ).map((shape) => wet(shape, 0.5)),
    )
  const drops: readonly Corner3[] = [
    [0.03, 0.8, 0.028],
    [0.95, 0.55, 0.024],
    [0.52, 0.06, 0.02],
    [0.45, 0.95, 0.016],
    [0.9, 0.93, 0.018],
  ]
  return join([
    // All of it is mud, pressed out from under the shoes.
    ...pool(
      laidOver(splash(12, 0.24), area),
      ...([[bottom, bottom + 0.006], 0.02, colors.smear] as const),
    ).map((shape) => wet(shape, 0.1)),
    ...foot(-0.17, -0.088, 0.05),
    ...foot(0.17, 0.088, -0.04),
    ...drops.map(([x, z, radius]) => {
      const spot = part([x, z, 0, 0])
      const reach = Math.min(
        ...[radius, spot.x - area.x, area.x + area.width - spot.x],
        ...[spot.z - area.z, area.z + area.depth - spot.z],
      )
      return wet(
        flat(
          Array.from({ length: 8 }, (_, i): Corner => {
            const way = (i / 8) * 2 * Math.PI
            return [
              spot.x + reach * Math.cos(way),
              spot.z + reach * Math.sin(way),
            ]
          }),
          ...([bottom + 0.008, colors.print] as const),
        ),
        1.5,
      )
    }),
    // Light on what is still wet
    ...(
      [
        [-0.1, -0.115, 0.06],
        [0.21, 0.05, 0.06],
        [-0.02, 0.1, 0.05],
      ] as const
    ).map(([x, z, long]) =>
      wet(
        flat(
          [
            [x - long, z + 0.002],
            [x, z - 0.008],
            [x + long, z],
            [x, z + 0.006],
          ],
          ...([bottom + 0.0195, colors.wet] as const),
        ),
        2,
      ),
    ),
  ])
}

const PUDDLE = { edge: 0x6db3dd, water: 0x8fcdf0, light: 0xf2fbff }

/** A puddle under a leak in the roof, around its middle, on top of any rug, with light on it. */
export const roofPuddle = ({ width, height }: Rect, unitsPerTile: number) => {
  const size = { width: width / unitsPerTile, depth: height / unitsPerTile }
  const area = { x: -size.width / 2, z: -size.depth / 2, ...size }
  const bottom = RUG_HEIGHT + 0.004
  const layers = [
    [31, 1, PUDDLE.edge, 0],
    [31, 0.82, PUDDLE.water, 0.006],
  ] as const
  return join([
    ...layers.flatMap(([seed, by, color, up]) =>
      pool(
        laidOver(splash(seed, 0.16), area, by),
        ...([[bottom + up, bottom + up + 0.005], 0.02, color] as const),
      ).map((shape) => cover(shape, "plain", 2)),
    ),
    cover(
      flat(
        laidOver(splash(5, 0.2, 16), {
          ...{ x: area.x + 0.3 * size.width, z: area.z + 0.22 * size.depth },
          ...{ width: 0.28 * size.width, depth: 0.12 * size.depth },
        }),
        ...([bottom + 0.0125, PUDDLE.light] as const),
      ),
      ...(["plain", 2] as const),
    ),
  ])
}
