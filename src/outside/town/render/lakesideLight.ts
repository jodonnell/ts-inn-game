import {
  FRONT_DOOR,
  JETTY_AT,
  LAKESIDE_THINGS,
} from "@/src/outside/town/sim/map/lakeside"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import type { Tools } from "./building"
import { createGlow, type Corner } from "./glow"
import type { Vec } from "./mason"
import { treesOf } from "./trees"

/*
 * The light about the inn that is seen from everywhere, also where nobody looks: it says where
 * home is, and what is woods. The cone of who looks goes over it as over all else.
 */

const LAMP = 0xffa850
/** What lamps throw on the ground, with its corner there. */
export const createPools = (corner: Readonly<{ x: number; y: number }>) => {
  const { pool, three, finish } = createGlow()
  for (const { kind, x, y, width, depth } of LAKESIDE_THINGS)
    if (kind === "lotLamp") pool(x + width / 2, y + depth / 2, 4.6, 0.2, LAMP)
  pool(JETTY_AT.x + JETTY_AT.width, JETTY_AT.y + JETTY_AT.depth, 1.7, 0.3, LAMP)

  // Out of the front door, wider the further it goes
  const { x, y, width } = FRONT_DOOR
  const steps = 6
  const at = (i: number, side: number, bright: number): Corner => {
    const far = i / steps
    const half = width / 2 - 0.1 + far * 1.1
    return [
      x + width / 2 + side * half,
      y - far * 4.4,
      bright * (1 - far) ** 1.5,
    ]
  }
  for (let i = 0; i < steps; i += 1)
    for (const [left, right, a, b] of [
      [-1, -0.6, 0, 1],
      [-0.6, 0.6, 1, 1],
      [0.6, 1, 1, 0],
    ]) {
      const bright = 0.32
      const [one, two] = [at(i, left, a * bright), at(i, right, b * bright)]
      const [three3, four] = [
        at(i + 1, right, b * bright),
        at(i + 1, left, a * bright),
      ]
      three(0xffb050, one, two, three3)
      three(0xffb050, one, three3, four)
    }

  const { mesh, dispose } = finish("pools of light")
  mesh.position.set(corner.x, 0, corner.y)
  return { mesh, dispose }
}

/** So many sides a tree has, and how dark those are that look at the moon, or beside it. */
const AROUND = 8
const MOONLIT = [
  [5, 0.75],
  [6, 0.45],
  [7, 0.3],
  [0, 0.42],
  [1, 0.66],
  [2, 0.85],
] as const
/** A thin coat of moonlight on the branches, for woods to be told as such in the dark. */
export const moonOnTrees = (
  { m }: Pick<Tools, "m">,
  things: readonly TownThing[],
) =>
  m.with({ gloss: 0 }, () => {
    for (const { x, z, rows } of things.flatMap(treesOf))
      for (const { up, wide, tall, lean, color } of rows)
        for (const [side, dark] of MOONLIT) {
          const on = (by: number, radius: number, height: number): Vec => {
            const angle = ((side + by) / AROUND) * 2 * Math.PI
            return [
              x + lean + Math.sin(angle) * radius,
              up + height,
              z + lean + Math.cos(angle) * radius,
            ]
          }
          // Only the outer half of each row, so that what is under it stays dark
          m.patch(
            [
              on(0, wide * 1.02, 0),
              on(1, wide * 1.02, 0),
              on(1, wide * 0.55, tall * 0.44),
              on(0, wide * 0.55, tall * 0.44),
            ],
            mixed(mixed(color, 0x2f5a50, 0.4), 0x070c12, dark),
          )
        }
  })
