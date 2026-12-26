import { KEY_BRASS } from "./keys"
import {
  ball,
  block,
  cover,
  IRON,
  join,
  polished,
  rod,
  spindle,
  varnished,
  type Corner3,
} from "@/src/shared/render/shapes"
import { PLUNGER } from "./signs"
import type { ToolShapes } from "./tools"

/*
 * The tools that people work with, in two parts each: see `tools.ts`.
 */

/** A drop of water, around its middle. */
export const drop = () =>
  cover(
    spindle(
      { x: 0, z: 0 },
      [
        [0, -0.096],
        [0.05, -0.078],
        [0.074, -0.03],
        [0.066, 0.03],
        [0.034, 0.11],
        [0, 0.23],
      ],
      ...([0x9ad8fb, 14] as const),
    ),
    ...(["plain", 2] as const),
  )

/** The strings of a mop, as they lie on the floor. */
const mop = () => {
  const strings = 9
  return join([
    ...Array.from({ length: strings }, (_, i) => {
      const way = (i / strings) * 2 * Math.PI
      const [x, z] = [Math.cos(way), Math.sin(way)]
      return rod(
        [
          [0.02 * x, 0.1, 0.02 * z],
          [0.075 * x, 0.06, 0.075 * z],
          [0.125 * x, 0.03, 0.125 * z],
        ],
        ...([0.034, i % 3 ? 0xf6efdf : 0xdcd2bd, 4] as const),
      )
    }),
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0.08],
        [0.05, 0.085],
        [0.045, 0.15],
        [0, 0.16],
      ],
      ...([0xc23a34, 10] as const),
    ),
  ])
}

/** The rubber cup of a plunger, with its mouth down. */
const plungerCup = () =>
  cover(
    spindle(
      { x: 0, z: 0 },
      [
        [0.095, 0.015],
        [0.12, 0],
        [0.125, 0.025],
        [0.105, 0.075],
        [0.055, 0.1],
        [0.04, 0.14],
        [0, 0.145],
      ],
      ...([PLUNGER.cup, 18] as const),
    ),
    ...(["plain", 0.5] as const),
  )

/** The soft head of a duster, the same from every side: tufts around a ball. */
const dusterHead = () =>
  join([
    ball({ x: 0, z: 0 }, 0, 0.085, 0xe58a3a),
    ...Array.from({ length: 26 }, (_, i) => {
      // Spread evenly over it
      const up = 1 - (2 * (i + 0.5)) / 26
      const way = i * Math.PI * (3 - Math.sqrt(5))
      const wide = Math.sqrt(1 - up * up)
      const [x, z] = [wide * Math.cos(way), wide * Math.sin(way)]
      const at = (far: number): Corner3 => [far * x, far * up, far * z]
      return rod(
        [at(0.06), at(0.15)],
        ...([0.045, i % 3 ? 0xf2a14e : 0xffc27a, 4] as const),
      )
    }),
  ])

/** The handle of a tool, from its foot to 1 above it. */
const toolHandle = (color: number) =>
  varnished(
    rod(
      [
        [0, 0.06, 0],
        [0, 1, 0],
      ],
      ...([0.02, color, 1] as const),
    ),
  )

/**
 * A hammer. Its head turns with its handle, so it is part of that, which is drawn shorter
 * along itself than here: hence so long a block. Its foot is the end of the wood.
 */
const HAMMER = { iron: 0x596066, wood: 0xd09a5a, handle: 0.37 }
const hammer = () => {
  const long = (far: number) => far / HAMMER.handle
  const iron = (z: number, depth: number, thick: number) =>
    polished(
      block(
        { x: -thick / 2, z, width: thick, depth },
        ...([long(-thick / 2), long(thick), HAMMER.iron, 0] as const),
      ),
    )
  return {
    foot: polished(ball({ x: 0, z: 0 }, 0, 0.026, HAMMER.wood)),
    handle: join([
      toolHandle(HAMMER.wood),
      iron(-0.045, 0.1, 0.058),
      // Its face, which strikes, and its claw
      ...[iron(-0.075, 0.03, 0.074), iron(0.055, 0.05, 0.034)],
    ]),
  }
}

/** The same for junk, with a long handle and a head that is as thick at both ends. */
const SLEDGE = { iron: 0x6d7479, wood: 0xc08a4c, handle: 0.8 }
const sledge = () => {
  const long = (far: number) => far / SLEDGE.handle
  const iron = (half: number, thick: number) =>
    polished(
      block(
        { x: -thick / 2, z: -half, width: thick, depth: 2 * half },
        ...([long(-thick / 2), long(thick), SLEDGE.iron, 0] as const),
      ),
    )
  return {
    foot: polished(ball({ x: 0, z: 0 }, 0, 0.034, SLEDGE.wood)),
    handle: join([toolHandle(SLEDGE.wood), iron(0.13, 0.12), iron(0.16, 0.1)]),
  }
}

/** A kitchen knife. Its foot is the point, and its handle has the blade as well. */
const KNIFE = { steel: 0xd5dbe0, grip: 0x3a2a22 }
const knife = () => ({
  foot: polished(ball({ x: 0, z: 0 }, 0, 0.006, KNIFE.steel)),
  handle: join([
    polished(
      block(
        { x: -0.006, z: -0.035, width: 0.012, depth: 0.07 },
        ...([0, 0.64, KNIFE.steel, 0] as const),
      ),
    ),
    varnished(
      block(
        { x: -0.016, z: -0.02, width: 0.032, depth: 0.045 },
        ...([0.62, 0.38, KNIFE.grip, 0] as const),
      ),
    ),
  ]),
})

/** A log for the fire. Its foot is the cut end ahead, and its handle all the rest. */
const LOG = { radius: 0.055, bark: 0x7a5233, cut: 0xe2b77c }
/** Something round that is as thick from 0 to so far up, and closed. */
const stub = (radius: number, from: number, to: number, color: number) =>
  spindle(
    { x: 0, z: 0 },
    [
      [0, from],
      [radius, from],
      [radius, to],
      [0, to],
    ],
    ...([color, 12] as const),
  )
const log = () => ({
  foot: stub(LOG.radius * 0.9, -0.004, 0.02, LOG.cut).rotateX(Math.PI / 2),
  handle: cover(
    join([
      stub(LOG.radius, 0.01, 0.99, LOG.bark),
      stub(LOG.radius * 0.9, 0.98, 1, LOG.cut),
    ]),
    ...(["wood", 0.3] as const),
  ),
})

/** An iron poker with a brass knob. Its foot is a hook, for the embers. */
const poker = () => ({
  foot: rod(
    [
      [0, 0, 0],
      [0, 0.03, 0.02],
      [0, 0.07, 0],
    ],
    ...([0.016, IRON] as const),
  ),
  handle: join([
    rod(
      [
        [0, 0, 0],
        [0, 0.95, 0],
      ],
      ...([0.018, IRON, 1] as const),
    ),
    polished(stub(0.03, 0.93, 1, KEY_BRASS)),
  ]),
})

/** What people work with, each in two parts, and a drop of water: see `tools.ts`. */
export const toolShapes = (): ToolShapes => ({
  parts: {
    mop: { foot: mop(), handle: toolHandle(0xd09a5a) },
    plunger: { foot: plungerCup(), handle: toolHandle(PLUNGER.handle) },
    duster: { foot: dusterHead(), handle: toolHandle(0xd09a5a) },
    hammer: hammer(),
    sledge: sledge(),
    ...{ log: log(), poker: poker(), knife: knife() },
  },
  drop: drop(),
})
