import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
} from "three"
import {
  FRONT_DOOR,
  JETTY_AT,
  LAKESIDE_THINGS,
} from "@/src/outside/town/sim/map/lakeside"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import type { Tools } from "./building"
import type { Vec } from "./mason"
import { treesOf } from "./trees"

/*
 * The light about the inn that is seen from everywhere, also where nobody looks: it says where
 * home is, and what is woods. The cone of who looks goes over it as over all else.
 */

const LAMP = 0xffa850
/** Just over the ground */
const UP = 0.035
const SIDES = 28

type Corner = readonly [x: number, z: number, bright: number]

/** What lamps throw on the ground, with its corner there. It only adds light. */
export const createPools = (corner: Readonly<{ x: number; y: number }>) => {
  const places: number[] = []
  const colors: number[] = []
  const three = (color: number, ...all: readonly [Corner, Corner, Corner]) => {
    const own = new Color(color)
    for (const [x, z, bright] of all) {
      places.push(x, UP, z)
      colors.push(own.r * bright, own.g * bright, own.b * bright)
    }
  }
  /** Bright in its middle, and nothing at its edge. */
  const pool = (x: number, z: number, wide: number, bright: number) => {
    const rings = Array.from({ length: 9 }, (_, i) => {
      const far = i / 8
      return [far, (1 - far * far) ** 2.5] as const
    })
    rings.slice(1).forEach(([far, dim], i) => {
      const [near, full] = rings[i]
      for (let side = 0; side < SIDES; side += 1) {
        const on = (by: number, out: number, light: number): Corner => {
          const angle = ((side + by) / SIDES) * 2 * Math.PI
          return [
            x + Math.sin(angle) * out * wide,
            z + Math.cos(angle) * out * wide,
            light * bright,
          ]
        }
        three(LAMP, on(0, far, dim), on(1, far, dim), on(1, near, full))
        if (near > 0)
          three(LAMP, on(0, far, dim), on(1, near, full), on(0, near, full))
      }
    })
  }
  for (const { kind, x, y, width, depth } of LAKESIDE_THINGS)
    if (kind === "lotLamp") pool(x + width / 2, y + depth / 2, 4.6, 0.2)
  pool(JETTY_AT.x + JETTY_AT.width, JETTY_AT.y + JETTY_AT.depth, 1.7, 0.3)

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

  const shape = new BufferGeometry()
  shape.setAttribute("position", new Float32BufferAttribute(places, 3))
  shape.setAttribute("color", new Float32BufferAttribute(colors, 3))
  const material = new MeshBasicMaterial({
    ...{ vertexColors: true, blending: AdditiveBlending, transparent: true },
    depthWrite: false,
  })
  const mesh = new Mesh(shape, material)
  mesh.name = "pools of light"
  mesh.position.set(corner.x, 0, corner.y)
  return {
    mesh,
    dispose() {
      shape.dispose()
      material.dispose()
    },
  }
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
