import type { BufferGeometry } from "three"
import type { Litter } from "@/src/sim/world"
import { middleOf } from "./areas"
import { RUG_HEIGHT } from "./rugs"
import {
  block,
  cover,
  glazed,
  join,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
} from "./shapes"

/*
 * What guests have left on the floor, for someone to pick up. Each thing is larger
 * than life, and lies askew, so that it looks neither like a part of the room nor
 * like something put there.
 */

const CLOTH = { white: 0xfdf9f0, blue: 0x4c86a3 }
const GLASS = 0x4cc274
const CHINA = 0xfdfaf2
/** How much larger than the rest the small things are, to be seen at night. */
const ENLARGED = 4 / 3
const ORIGIN = { x: 0, z: 0 }

/** Rounder than a box and squarer than a ball. */
const plump = (value: number) => Math.sign(value) * Math.abs(value) ** 0.55

/** One from a bed, with the dent of a head in it. */
const pillow = () => {
  const [width, depth, height] = [0.6, 0.38, 0.2]
  return [
    surface(
      28,
      10,
      (u, v) => {
        const [way, rise] = [-u * 2 * Math.PI, (v - 0.5) * Math.PI]
        const out = Math.max(0, Math.cos(rise)) ** 0.6
        const dent = v > 0.5 ? 0.05 * (1 - out) : 0
        return [
          (width / 2) * plump(Math.cos(way)) * out,
          (height / 2) * (1 + Math.sin(rise)) - dent,
          (depth / 2) * plump(Math.sin(way)) * out,
        ]
      },
      CLOTH.white,
    ).rotateY(0.3),
  ]
}

/** A towel as it was dropped: in folds, pulled together, with striped ends. */
const towel = (
  [width, depth, height]: readonly [number, number, number],
  seed: number,
  [color, stripe]: readonly [number, number],
) =>
  surface(
    36,
    16,
    (u, v) => {
      const [along, across] = [2 * u - 1, 2 * v - 1]
      // Its ends fan out, and its sides go in and out.
      const pinch = 0.66 + 0.3 * along ** 2 + 0.04 * Math.sin(9 * along + seed)
      const bend = 0.12 * Math.sin(2.6 * along + seed)
      const edge = (1 - across ** 6) * (1 - along ** 10)
      const folds =
        0.5 +
        0.3 * Math.sin(8 * across + 2 * Math.sin(2.5 * along + seed)) +
        0.2 * Math.sin(5 * along + 3 * across + 2 * seed)
      const heap = 1 - 0.65 * along ** 2
      return [
        (width / 2) * along * (1 - 0.05 * across ** 2),
        height * edge * heap * (0.3 + 0.7 * folds),
        (-depth / 2) * (across * pinch + bend) * 0.92,
      ]
    },
    (u) =>
      [2, 3, 5, 30, 32, 33].includes(Math.floor(u * 36)) ? stripe : color,
  )

const towels = () => [
  towel([0.84, 0.6, 0.2], 1, [CLOTH.white, CLOTH.blue]).rotateY(0.12),
  towel([0.52, 0.4, 0.17], 4, [CLOTH.blue, CLOTH.white])
    .rotateY(-0.9)
    .translate(0.12, 0.07, 0),
]

/** An empty one on its side. */
const bottle = () => {
  const turned = (profile: readonly Corner[], color: number) =>
    spindle(ORIGIN, profile, color, 18)
  const wide = 0.085
  return [
    cover(
      turned(
        [
          [0, 0],
          [wide - 0.01, 0],
          [wide, 0.015],
          [wide, 0.28],
          [0.032, 0.37],
          [0.03, 0.48],
        ],
        GLASS,
      ),
      ...(["plain", 2] as const),
    ),
    turned(
      [
        [wide + 0.002, 0.08],
        [wide + 0.002, 0.22],
      ],
      0xf6e7c1,
    ),
    turned(
      [
        [0.034, 0.41],
        [0.036, 0.485],
        [0.02, 0.485],
      ],
      0xc23a34,
    ),
  ].map((shape) =>
    shape
      .translate(0, -0.243, 0)
      .rotateZ(-Math.PI / 2)
      .rotateY(0.25)
      .translate(0, wide + 0.003, 0)
      .scale(ENLARGED, ENLARGED, ENLARGED),
  )
}

/** With what is left of a breakfast. */
const tray = () => {
  const [width, depth] = [0.78, 0.48]
  const wood = (area: Area, height: number, color: number) =>
    varnished(block(area, 0, height, color, 0))
  const rim = 0.03
  const [west, north] = [-width / 2, -depth / 2]
  const along = { x: west, width, depth: rim }
  const across = { z: north, width: rim, depth }
  const china = (x: number, z: number, profile: readonly Corner[]) =>
    glazed(spindle({ x, z }, profile, CHINA, 22))
  return [
    wood({ x: west, z: north, width, depth }, 0.025, 0xb5402c),
    wood({ ...along, z: north }, 0.07, 0xfaf0d6),
    wood({ ...along, z: -north - rim }, 0.07, 0xfaf0d6),
    wood({ ...across, x: west }, 0.07, 0xfaf0d6),
    wood({ ...across, x: -west - rim }, 0.07, 0xfaf0d6),
    china(-0.15, 0, [
      [0.1, 0.027],
      [0.185, 0.055],
      [0.185, 0.062],
      [0.11, 0.04],
      [0, 0.04],
    ]),
    // A crust, and crumbs
    block(
      { x: -0.21, z: -0.07, width: 0.12, depth: 0.07 },
      ...([0.042, 0.035, 0xb9783f, 0.015] as const),
    ).rotateY(0.1),
    block(
      { x: -0.1, z: 0.03, width: 0.03, depth: 0.03 },
      ...([0.042, 0.012, 0xb9783f, 0] as const),
    ),
    china(0.2, -0.06, [
      [0, 0.027],
      [0.05, 0.027],
      [0.085, 0.09],
      [0.092, 0.15],
      [0.08, 0.15],
      [0.07, 0.07],
      [0, 0.06],
    ]),
    polished(
      rod(
        [
          [0.08, 0.045, 0.15],
          [0.32, 0.045, 0.12],
        ],
        ...([0.012, 0xd5dbe0, 1] as const),
      ),
    ),
  ].map((shape) => shape.rotateY(-0.12).scale(ENLARGED, ENLARGED, ENLARGED))
}

const SHAPES: Readonly<Record<Litter["kind"], () => BufferGeometry[]>> = {
  ...{ towels, pillow, bottle, tray },
}

/** What lies in an area, by its kind: on top of any rug. */
export const litterShape = (kind: Litter["kind"], area: Area) => {
  const { x, z } = middleOf(area)
  return join(SHAPES[kind]()).translate(x, RUG_HEIGHT + 0.002, z)
}
