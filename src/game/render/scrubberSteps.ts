import type { BufferGeometry } from "three"
import type { ScrubberStep } from "@/src/game/sim/scrubber"
import { drawerOf, fanOf, TOP_OF_SCRUBBER as TOP } from "@/src/render/scrubber"
import {
  block,
  glazed,
  IRON,
  join,
  polished,
  post,
  rod,
  type Area,
} from "@/src/shared/render/shapes"

/* What the scrubber has to it after each step that it is made better by: a drum with a bigger filter
 * and a battery, both on top of it, and rubber all around its openings, held by clamps. */

const [ZINC, STEEL, CASE, LID] = [0xa9b4b6, 0x8f979c, 0x3d5a6c, 0x2a333a]
const [RUBBER, CLAMP, RED] = [0x17191b, 0xe0b23c, 0xc4402f]

/** The drum lies across the front of its top. */
const drumOf = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.06 * width, z: z + 0.66 * depth, up: TOP + 0.2 },
  ...{ long: 0.48 * width, radius: 0.18 },
})
/** The battery stands to the right of it. */
const batteryAt = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.6 * width, z: z + 0.52 * depth },
  ...{ width: 0.34 * width, depth: 0.3 * depth, high: 0.22 },
})

/** Where the lamps of the battery are, from the first to be lit to the last. */
export const batteryLampsOf = (area: Area, many: number) => {
  const { x, z, width, depth, high } = batteryAt(area)
  return Array.from({ length: many }, (_, i) => ({
    x: x + ((i + 0.5) / many) * width,
    ...{ up: TOP + 0.6 * high, z: z + depth + 0.008 },
  }))
}

const lying = (area: Area, from: number, long: number, wide: number) => {
  const { x, z, up } = drumOf(area)
  return (color: number) =>
    polished(
      post({ x: 0, z: 0 }, wide, wide, 0, long, color)
        .rotateZ(-Math.PI / 2)
        .translate(x + from, up, z),
    )
}
/** So many ribs go around the drum. */
const RIBS = 6

const filter = (area: Area): BufferGeometry => {
  const { x, z, long, radius } = drumOf(area)
  return join([
    lying(area, 0, long, radius - 0.02)(ZINC),
    ...Array.from({ length: RIBS }, (_, i) =>
      lying(area, (i / (RIBS - 1)) * (long - 0.03), 0.03, radius)(STEEL),
    ),
    // What it lies on
    ...[0.12, 0.76].map((share) =>
      block(
        {
          ...{ x: x + share * long, z: z - 0.13 },
          ...{ width: 0.05, depth: 0.26 },
        },
        ...([TOP - 0.01, 0.09, IRON, 0] as const),
      ),
    ),
  ])
}

const battery = (area: Area): BufferGeometry => {
  const { x, z, width, depth, high } = batteryAt(area)
  const poles = [0.25, 0.75].map((share) => x + share * width)
  const middle = z + 0.4 * depth
  return join([
    glazed(block({ x, z, width, depth }, TOP - 0.01, high, CASE, 0.02)),
    block(
      { x: x - 0.01, z: z - 0.01, width: width + 0.02, depth: depth + 0.02 },
      ...([TOP + high - 0.03, 0.04, LID, 0.01] as const),
    ),
    ...poles.map((x, i) =>
      polished(
        post(
          { x, z: middle },
          ...([0.028, 0.028, TOP + high, 0.05] as const),
          i === 0 ? RED : IRON,
        ),
      ),
    ),
    // Its cables go over the back into the cabinet
    ...poles.map((x, i) =>
      rod(
        [
          [x, TOP + high + 0.04, middle],
          [x, TOP + high + 0.07, z - 0.04],
          [x, TOP - 0.02, z - 0.1],
        ],
        ...([0.014, i === 0 ? RED : IRON] as const),
      ),
    ),
  ])
}

const seal = (area: Area): BufferGeometry => {
  const { x, up, z, radius } = fanOf(area)
  const drawer = drawerOf(area)
  const front = drawer.z
  const around = Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * 2 * Math.PI
    const far = radius + 0.075
    return [x + far * Math.cos(turn), up + far * Math.sin(turn), z] as const
  })
  const [left, right] = [area.x + 0.12 * area.width, area.x + 0.88 * area.width]
  const [low, high] = [drawer.up - 0.18, drawer.up + 0.16]
  const clamp = (x: number, up: number) =>
    polished(
      block(
        { x: x - 0.035, z: front - 0.03, width: 0.07, depth: 0.05 },
        ...([up - 0.045, 0.09, CLAMP, 0.01] as const),
      ),
    )
  return join([
    rod(around, 0.034, RUBBER, 48),
    ...[low, high].map((up) =>
      block(
        { x: left, z: front - 0.05, width: right - left, depth: 0.05 },
        ...([up - 0.025, 0.05, RUBBER, 0.015] as const),
      ),
    ),
    ...[left, right].map((x) =>
      block(
        { x: x - 0.025, z: front - 0.05, width: 0.05, depth: 0.05 },
        ...([low, high - low, RUBBER, 0.015] as const),
      ),
    ),
    ...[left, right].flatMap((x) => [clamp(x, low + 0.05), clamp(x, high)]),
    ...[-1, 1].flatMap((side) =>
      [-1, 1].map((over) =>
        clamp(
          x + side * 0.72 * (radius + 0.075),
          up + over * 0.72 * (radius + 0.075),
        ),
      ),
    ),
  ])
}

export const SCRUBBER_STEPS: readonly (readonly [
  ScrubberStep,
  (area: Area) => BufferGeometry,
])[] = [
  ["filter", filter],
  ["battery", battery],
  ["seal", seal],
]
