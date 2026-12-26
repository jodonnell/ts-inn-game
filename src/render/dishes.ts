import type { BufferGeometry } from "three"
import { randomFrom } from "@/src/shared/sim/random"
import {
  ball,
  block,
  cover,
  join,
  paint,
  spindle,
} from "@/src/shared/render/shapes"
import { slice, TOAST } from "./toast"

/*
 * What there is more or less of on the counters of the kitchen: slices of bread in a basket,
 * eggs in their carton, foam over what is in the sink, and drops on what was washed. Each is one
 * shape of equal parts, of which so many are drawn: see `Several`.
 */

/** A shape of so many parts with as many corners each, of which the first few are drawn. */
export type Several = Readonly<{ shape: BufferGeometry; most: number }>

const several = (parts: readonly BufferGeometry[]): Several => ({
  most: parts.length,
  shape: join(parts),
})

/** Has this many of its parts drawn, or all if there are more. */
export const drawSome = ({ shape, most }: Several, count: number) => {
  const all = shape.index?.count ?? shape.getAttribute("position").count
  shape.setDrawRange(0, (all / most) * Math.max(0, Math.min(most, count)))
}

const WICKER = { dark: 0x8a5a2c, light: 0xb98246 }
const BASKET = { width: 0.42, depth: 0.42, across: 6 }

/** A flat basket, around the middle of its underside. */
export const basketShape = (): BufferGeometry => {
  const { width, depth } = BASKET
  const [west, north] = [-width / 2, -depth / 2]
  const side = (area: { x: number; z: number; width: number; depth: number }) =>
    [0, 1, 2].map((i) =>
      block(
        area,
        ...([0.026 * i, 0.024, i === 1 ? WICKER.dark : WICKER.light] as const),
        0.006,
      ),
    )
  return join([
    block(
      { x: west, z: north, width, depth },
      ...([0, 0.012, WICKER.dark, 0] as const),
    ),
    ...[north, -north - 0.025].flatMap((z) =>
      side({ x: west, z, width, depth: 0.025 }),
    ),
    ...[west, -west - 0.025].flatMap((x) =>
      side({ x, z: north, width: 0.025, depth }),
    ),
  ])
}

/** The slices in it, on their edge in two rows, the front one first. */
export const slicesInBasket = (): Several =>
  several(
    [0.095, -0.095].flatMap((z) =>
      Array.from({ length: BASKET.across }, (_, i) =>
        slice(TOAST.raw)
          .rotateY(Math.PI / 2)
          .rotateZ(0.12)
          .translate(-0.155 + 0.063 * i, 0.014, z),
      ),
    ),
  )

const CARTON = { pitch: 0.105, across: 3, along: 4, color: 0x8f9aa0 }
const cupAt = (i: number) => ({
  x: CARTON.pitch * ((i % CARTON.across) - (CARTON.across - 1) / 2),
  z: CARTON.pitch * ((CARTON.along - 1) / 2 - Math.floor(i / CARTON.across)),
})

/** Of gray cardboard, with a dark hollow for each egg, for one to see how many are gone. */
export const cartonShape = (): BufferGeometry => {
  const { pitch, across, along, color } = CARTON
  const [width, depth] = [pitch * across + 0.02, pitch * along + 0.02]
  return join([
    block(
      { x: -width / 2, z: -depth / 2, width, depth },
      ...([0, 0.05, color, 0.01] as const),
    ),
    ...Array.from({ length: across * along }, (_, i) =>
      spindle(
        cupAt(i),
        [
          [0.042, 0.051],
          [0, 0.052],
        ],
        ...([0x4b5358, 12] as const),
      ),
    ),
  ])
}

export const eggsInCarton = (): Several =>
  several(
    Array.from({ length: CARTON.across * CARTON.along }, (_, i) =>
      ball(cupAt(i), 0.074, 0.042, i % 3 === 1 ? 0xe9c39c : 0xf6e3c8, 1.25),
    ),
  )

/** White bubbles all around the edge of the water, more in some places than in others. */
export const foamOn = (
  { width, depth }: Readonly<{ width: number; depth: number }>,
  /** So many parts, each spread all around. */
  parts: number,
): Several => {
  const random = randomFrom(11)
  const BUBBLES = 16
  return several(
    Array.from({ length: parts }, (_, part) =>
      join(
        Array.from({ length: BUBBLES }, (_, i) => {
          const turn =
            ((i + part / parts + 0.5 * random()) / BUBBLES) * 2 * Math.PI
          const [right, front] = [Math.cos(turn), Math.sin(turn)]
          // Around an oblong, as the basin is
          const out = 1 / Math.max(Math.abs(right), Math.abs(front))
          const inwards = 1 - 0.16 * random()
          const size = 0.026 + 0.026 * random()
          return cover(
            paint(
              ball(
                {
                  x: (width / 2 - 0.03) * out * right * inwards,
                  z: (depth / 2 - 0.03) * out * front * inwards,
                },
                ...([0.012 + 0.012 * part, size, 0xffffff, 0.8] as const),
              ),
              i % 4 === 0 ? 0xe3f1f6 : 0xffffff,
            ),
            ...(["plain", 0.5] as const),
          )
        }),
      ),
    ),
  )
}

/** Drops of water that hang on a tray and its plate, on its upper side. */
export const dropsOn = (
  { width, depth }: Readonly<{ width: number; depth: number }>,
  up: number,
): BufferGeometry => {
  const random = randomFrom(23)
  return join(
    Array.from({ length: 22 }, () =>
      cover(
        ball(
          {
            x: (random() - 0.5) * 0.86 * width,
            z: (random() - 0.5) * 0.86 * depth,
          },
          ...([up, 0.011 + 0.011 * random(), 0xe9faff, 0.7] as const),
        ),
        ...(["plain", 1] as const),
      ),
    ),
  )
}
