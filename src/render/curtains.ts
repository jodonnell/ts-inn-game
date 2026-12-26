import { shade } from "@/src/shared/render/bodies"
import type { Room } from "./hangings"
import {
  BRASS,
  cover,
  polished,
  rod,
  spindle,
  surface,
  type Corner3,
} from "@/src/shared/render/shapes"
import { GLASS } from "./windowsAndLamps"

/*
 * The curtains of windows, and the valance over some.
 */

/** With gold along their hems, and around them where they are held back. */
const BURGUNDY = [0x7d2634, 0xd9a24a] as const

export const CURTAINS: Readonly<
  Record<Room, readonly [cloth: number, lining: number]>
> = {
  hallway: BURGUNDY,
  bedroom: BURGUNDY,
  bathroom: [0xf3ead3, 0x8c9457],
  manager: [0x59622f, 0xd9a24a],
  lobby: BURGUNDY,
  // These have no windows: as the lobby's, if they ever have
  street: BURGUNDY,
  ...{ kitchen: BURGUNDY, cellar: BURGUNDY, passage: BURGUNDY, bar: BURGUNDY },
}

/** How far curtains hang from the wall, to clear the sill of a window. */
const HANG = 0.13

/** A brass rod with a ball at each end. */
const pole = (half: number, top: number) => [
  polished(
    rod(
      [
        [-half + 0.03, top, HANG],
        [half - 0.03, top, HANG],
      ],
      0.016,
      BRASS,
      1,
    ),
  ),
  ...[-1, 1].map((side) =>
    polished(
      spindle(
        { x: side * (half - 0.032), z: HANG },
        [
          [0.004, top - 0.03],
          [0.03, top],
          [0.004, top + 0.03],
        ],
        BRASS,
        8,
      ),
    ),
  ),
]

/** The colour of cloth in its folds: darker in the hollows, from -1 to 1. */
const inFolds = (cloth: number, fold: number) =>
  fold < -0.25 ? shade(cloth, 0.74) : cloth

/** Two curtains on a brass rod, each held back by a band. */
export const curtains = (
  width: number,
  glass: number,
  sill: number,
  [cloth, trim]: readonly [number, number],
) => {
  const half = width / 2
  const top = Math.min(sill + GLASS.height + 0.06, 1.865)
  const bottom = Math.max(0.5, sill - 0.24)
  const wide = half - glass / 2 + Math.min(0.14, 0.08 * glass)
  const tie = 0.42
  const folds = Math.max(3, Math.round(wide / 0.075))
  const drape = (side: 1 | -1) => {
    const at = (u: number, v: number, lift = 0) => {
      // Full at the rod, narrow at the band, and half as full below it
      const share =
        v > tie
          ? 0.42 + 0.58 * ((v - tie) / (1 - tie)) ** 0.8
          : 0.42 + 0.3 * ((tie - v) / tie) ** 0.7
      const along = side === 1 ? 1 - u : u
      const x = half - 0.02 - along * wide * share
      const fold = Math.sin(along * folds * 2 * Math.PI)
      const deep = 0.034 * Math.min(1, share * 1.3)
      return [
        side * x,
        bottom + v * (top - bottom),
        HANG + deep * fold + lift,
      ] as const
    }
    const bandAt = bottom + tie * (top - bottom)
    return [
      cover(
        surface(
          folds * 6,
          9,
          (u, v) => at(u, v),
          (u) =>
            inFolds(
              cloth,
              Math.sin((side === 1 ? 1 - u : u) * folds * 2 * Math.PI),
            ),
        ),
        "plain",
        0.12,
      ),
      // The hem, and the band that holds it back
      surface(folds * 6, 1, (u, v) => at(u, 0.02 + 0.05 * v, 0.003), trim),
      surface(
        8,
        1,
        (u, v) => {
          const [x, , z] = at(u, tie)
          return [
            x,
            bandAt - 0.025 + 0.05 * v + 0.03 * u * side,
            Math.max(z, HANG) + 0.02,
          ]
        },
        trim,
      ),
    ]
  }
  return [...drape(-1), ...drape(1), ...pole(half, top)]
}

/** A short gathered curtain along the top of a window, in three swags. */
export const valance = (
  width: number,
  sill: number,
  [cloth, trim]: readonly [number, number],
) => {
  const wide = width - 0.08
  const top = sill + GLASS.height + 0.16
  const swags = 3
  const at = (u: number, v: number, lift = 0): Corner3 => {
    const drop = 0.1 + 0.07 * Math.abs(Math.sin(u * swags * Math.PI)) ** 0.7
    return [
      (u - 0.5) * wide,
      top - drop * (1 - v),
      HANG + 0.016 * Math.sin(u * 22 * 2 * Math.PI) * (1.2 - v) + lift,
    ]
  }
  return [
    cover(
      surface(
        88,
        2,
        (u, v) => at(u, v),
        (u) => inFolds(cloth, Math.sin(u * 22 * 2 * Math.PI)),
      ),
      "plain",
      0.12,
    ),
    surface(88, 1, (u, v) => at(u, 0.16 * v, 0.003), trim),
    ...pole(width / 2, top),
  ]
}
