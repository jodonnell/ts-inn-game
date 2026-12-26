import type { BufferGeometry } from "three"
import { middleOf } from "./areas"
import { CLOTH } from "./linen"
import {
  ball,
  BRASS,
  block,
  glazed,
  join,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"
import { PICTURE_HEIGHT, plungerSign } from "./signs"

/*
 * What stands in a bathroom: white china and brass.
 */

const CHINA = 0xfdfbf6
const SEAT = 0x8a4d2e
/** How high the seat of a toilet is. */
export const SEAT_TOP = 0.45
/** In the toilet, whose lid is up for a plunger to get in. */
const WATER = 0x9fd0dd
/** The towels, white with blue stripes, as they lie on the floor too. */
const { white: TOWEL, blue: STRIPE } = CLOTH

type Spot = Readonly<{ x: number; z: number }>

/** Turned like a spindle, but so much deeper than it is wide. */
const oval = (
  { x, z }: Spot,
  deeper: number,
  profile: readonly Corner[],
  color: number,
  sides = 22,
) =>
  spindle({ x: 0, z: 0 }, profile, color, sides)
    .scale(1, 1, deeper)
    .translate(x, 0, z)

/** What stands in the bowl of a blocked one, nearly over its rim, and what floats there. */
const MURK = { water: 0x6e4f22, paper: 0xe9e2cf }

/**
 * What shows that a toilet is blocked: brown water up to its rim, some of it on the floor,
 * and a sign with a plunger on the wall over it.
 */
export const blockedToilet = (area: Area): BufferGeometry[] => {
  const { x } = middleOf(area)
  const bowl = { x, z: area.z + 0.54 }
  const size = 0.62
  const disc = (at: typeof bowl, radius: number, top: number) =>
    glazed(
      oval(
        at,
        1.25,
        [
          [radius, top - 0.02],
          [0.9 * radius, top],
          [0, top],
        ],
        MURK.water,
      ),
    )
  return [
    disc(bowl, 0.185, SEAT_TOP + 0.012),
    disc({ x: x + 0.16, z: bowl.z + 0.3 }, 0.24, 0.024),
    disc({ x: x - 0.2, z: bowl.z + 0.22 }, 0.13, 0.022),
    ...[
      [-0.05, 0.05, 0.4],
      [0.06, -0.06, -0.5],
    ].map(([aside, along, turn]) =>
      block(
        { x: -0.05, z: -0.035, width: 0.1, depth: 0.07 },
        ...([0, 0.012, MURK.paper, 0] as const),
      )
        .rotateY(turn)
        .translate(bowl.x + aside, SEAT_TOP + 0.012, bowl.z + along),
    ),
    ...plungerSign({ x: 0, top: 0, z: 0, width: 1.1, rim: 0xc23127 }).map(
      (shape) =>
        shape
          .scale(size, size, size)
          .translate(x, 0.95 + size * PICTURE_HEIGHT, area.z + 0.03),
    ),
  ]
}

export const toilet = (area: Area): BufferGeometry[] => {
  const { x } = middleOf(area)
  const bowl = { x, z: area.z + 0.54 }
  const wall = area.z + 0.02
  return [
    // The cistern, with its lid and lever
    glazed(
      block(
        { x: x - 0.27, z: wall, width: 0.54, depth: 0.2 },
        0.46,
        0.36,
        CHINA,
        0.035,
      ),
    ),
    glazed(
      block(
        { x: x - 0.295, z: wall, width: 0.59, depth: 0.23 },
        0.81,
        0.05,
        CHINA,
        0.02,
      ),
    ),
    polished(
      rod(
        [
          [x + 0.19, 0.75, wall + 0.2],
          [x + 0.19, 0.75, wall + 0.25],
          [x + 0.09, 0.73, wall + 0.25],
        ],
        0.014,
        BRASS,
      ),
    ),
    glazed(
      block(
        { x: x - 0.09, z: wall, width: 0.18, depth: 0.3 },
        0.2,
        0.28,
        CHINA,
        0.03,
      ),
    ),
    glazed(
      oval(
        bowl,
        1.25,
        [
          [0, 0],
          [0.155, 0],
          [0.16, 0.035],
          [0.115, 0.1],
          [0.12, 0.17],
          [0.2, 0.3],
          [0.225, 0.39],
          [0.225, 0.41],
          // Over its rim, and down to the water
          [0.17, 0.415],
          [0.16, 0.34],
          [0.13, 0.25],
        ],
        CHINA,
      ),
    ),
    varnished(
      oval(
        bowl,
        1.25,
        [
          [0.215, 0.405],
          [0.24, 0.415],
          [0.24, 0.435],
          [0.215, SEAT_TOP],
          [0.18, SEAT_TOP],
          [0.155, 0.435],
          [0.155, 0.41],
        ],
        SEAT,
      ),
    ),
    glazed(
      oval(
        bowl,
        1.25,
        [
          [0.15, 0.3],
          [0, 0.3],
        ],
        WATER,
      ),
    ),
  ]
}

/** How far out a tub is at this angle, from -1 to 1: more square than round. */
const square = (value: number) => Math.sign(value) * Math.abs(value) ** 0.72

/** The side of a tub all round, as wide at each height as the profile says. */
const shell = (
  { x, z }: Spot,
  [width, depth]: readonly [number, number],
  profile: readonly Corner[],
  color: number,
) =>
  surface(
    28,
    profile.length - 1,
    (u, v) => {
      const [out, height] = profile[Math.round(v * (profile.length - 1))]
      const turn = u * 2 * Math.PI
      return [
        x - (out * width * square(Math.cos(turn))) / 2,
        height,
        z + (out * depth * square(Math.sin(turn))) / 2,
      ]
    },
    color,
  )

/** A striped curtain drawn aside, on a rail that the pipe of a shower holds. */
const showerCurtain = (pipe: Spot, east: number) => {
  const [top, bottom] = [1.62, 0.66]
  const [from, to] = [pipe.z + 0.03, pipe.z + 0.38]
  return [
    polished(
      rod(
        [
          [pipe.x, 1.5, pipe.z],
          [pipe.x + 0.04, top, pipe.z],
          [east - 0.06, top, pipe.z],
          [east, top, pipe.z + 0.06],
          [east, top, to + 0.1],
        ],
        0.016,
        BRASS,
        20,
      ),
    ),
    surface(
      40,
      5,
      (u, v) => {
        const fold = Math.sin(u * 5 * 2 * Math.PI)
        // Gathered on the rail, and wider where it hangs free
        const along = to - u * (to - from) * (1 - 0.14 * v)
        return [
          east + (0.028 + 0.014 * (1 - v)) * fold,
          bottom + v * (top - bottom),
          along,
        ]
      },
      (u, v) =>
        v < 0.25
          ? 0x8c9457
          : u * 10 - Math.floor(u * 10) < 0.5
            ? CHINA
            : 0xe9f0f0,
    ),
  ]
}

/** A tub on four claws, with a shower over the end behind its curtain. */
export const bath = (area: Area): BufferGeometry[] => {
  const { x: west, z: north, width, depth } = area
  const tub = { x: west + width / 2, z: north + 0.1 + (depth - 0.12) / 2 }
  const size = [width - 0.1, depth - 0.16] as const
  const pipe = { x: west + 0.3, z: north + 0.1 }
  return [
    glazed(
      shell(
        tub,
        size,
        [
          [0, 0.12],
          [0.62, 0.12],
          [0.82, 0.2],
          [0.92, 0.36],
          [0.96, 0.54],
        ],
        0x6d7540,
      ),
    ),
    glazed(
      shell(
        tub,
        size,
        [
          [0.95, 0.53],
          [1, 0.55],
          [1.01, 0.575],
          [0.98, 0.59],
          [0.92, 0.58],
          [0.87, 0.46],
          [0.78, 0.26],
          [0.6, 0.19],
          [0, 0.18],
        ],
        CHINA,
      ),
    ),
    ...[-0.24, 0.24].flatMap((east) =>
      [-0.62, 0.62].map((south) =>
        polished(
          spindle(
            { x: tub.x + east, z: tub.z + south },
            [
              [0.035, 0],
              [0.055, 0.03],
              [0.03, 0.07],
              [0.06, 0.2],
            ],
            BRASS,
            8,
          ),
        ),
      ),
    ),
    ...showerCurtain(pipe, tub.x + size[0] / 2 - 0.05),
    // Two taps, and the pipe up to the shower
    polished(
      rod(
        [
          [pipe.x, 0.45, pipe.z],
          [pipe.x, 1.1, pipe.z],
          [pipe.x, 1.52, pipe.z + 0.02],
          [pipe.x, 1.56, pipe.z + 0.2],
          [pipe.x, 1.44, pipe.z + 0.3],
        ],
        0.018,
        BRASS,
        12,
      ),
    ),
    polished(
      spindle(
        { x: pipe.x, z: pipe.z + 0.31 },
        [
          [0.085, 1.38],
          [0.085, 1.4],
          [0.02, 1.45],
        ],
        BRASS,
      ),
    ),
    ...[0.1, 0.32].map((by) =>
      polished(
        rod(
          [
            [pipe.x + by, 0.5, pipe.z + 0.06],
            [pipe.x + by, 0.7, pipe.z + 0.06],
            [pipe.x + by, 0.7, pipe.z + 0.19],
            [pipe.x + by, 0.64, pipe.z + 0.21],
          ],
          0.018,
          BRASS,
          8,
        ),
      ),
    ),
  ]
}

/** A basin on a foot, with two taps. */
export const basin = (area: Area): BufferGeometry[] => {
  const { x } = middleOf(area)
  const spot = { x, z: area.z + 0.33 }
  const rim = 0.72
  return [
    glazed(
      spindle(
        { x, z: area.z + 0.27 },
        [
          [0, 0],
          [0.14, 0],
          [0.145, 0.04],
          [0.085, 0.1],
          [0.075, 0.4],
          [0.12, rim - 0.12],
        ],
        CHINA,
        16,
      ),
    ),
    glazed(
      block(
        { x: x - 0.33, z: area.z + 0.02, width: 0.66, depth: 0.16 },
        rim - 0.06,
        0.1,
        CHINA,
        0.03,
      ),
    ),
    glazed(
      oval(
        spot,
        0.82,
        [
          [0.1, rim - 0.15],
          [0.25, rim - 0.1],
          [0.33, rim - 0.02],
          [0.345, rim + 0.01],
          [0.31, rim + 0.02],
          [0.24, rim - 0.06],
          [0, rim - 0.1],
        ],
        CHINA,
      ),
    ),
    ...[-0.14, 0.14].map((by) =>
      polished(
        rod(
          [
            [x + by, rim, area.z + 0.1],
            [x + by, rim + 0.12, area.z + 0.1],
            [x + by, rim + 0.12, area.z + 0.21],
            [x + by, rim + 0.07, area.z + 0.22],
          ],
          0.016,
          BRASS,
          8,
        ),
      ),
    ),
  ]
}

/** How high the top bars of a towel rail are, which the towels hang over. */
const RAIL_TOP = 0.9

/**
 * A towel rail that stands on the floor: two brass ends on feet, with two bars
 * across at the top and one lower down, so that one sees through it.
 */
export const towelRail = (area: Area): BufferGeometry[] => {
  const { z } = middleOf(area)
  const [west, east] = [0.2, 0.8].map((along) => area.x + along * area.width)
  const ends = [west, east].flatMap((x) => [
    polished(
      rod(
        [
          [x, 0.02, z - 0.2],
          [x, 0.02, z + 0.2],
        ],
        0.016,
        BRASS,
        1,
      ),
    ),
    polished(
      rod(
        [
          [x, 0.02, z],
          [x, RAIL_TOP + 0.02, z],
        ],
        0.018,
        BRASS,
        1,
      ),
    ),
    polished(ball({ x, z }, RAIL_TOP + 0.05, 0.03, BRASS)),
  ])
  const across = (height: number, by: number) =>
    polished(
      rod(
        [
          [west, height, z + by],
          [east, height, z + by],
        ],
        0.014,
        BRASS,
        1,
      ),
    )
  return [
    ...ends,
    ...[-0.07, 0.07].map((by) => across(RAIL_TOP, by)),
    across(0.45, 0),
  ]
}

/**
 * A striped bath towel folded over the top bars of a towel rail, down both
 * sides, as a guest room's towels hang once they are back.
 */
export const towelsOnRail = (area: Area): BufferGeometry => {
  const { x, z } = middleOf(area)
  const width = 0.6 * area.width - 0.1
  const low = 0.5
  const side = (by: number, color: number, [from, to] = [low, RAIL_TOP]) =>
    surface(
      8,
      3,
      (u, v) => [
        x + (u - 0.5) * width * Math.sign(by),
        from + v * (to - from),
        z + by + 0.006 * Math.sin(u * 12) * (1 - v),
      ],
      color,
    )
  return join([
    side(0.085, TOWEL),
    side(-0.085, TOWEL),
    // Its stripes, in front, near the hem
    side(0.088, STRIPE, [low + 0.06, low + 0.1]),
    side(0.088, STRIPE, [low + 0.14, low + 0.17]),
    // Where it goes over the bars
    surface(
      4,
      4,
      (u, v) => [
        x + (u - 0.5) * width,
        RAIL_TOP + 0.04 * Math.sin(Math.PI * v),
        z + 0.085 * Math.cos(Math.PI * v),
      ],
      TOWEL,
    ),
  ])
}

/** Grubby, so that one can tell them from clean ones on the white tiles. */
const USED_TOWEL = 0xc2ab80

/** The same once who used them has left: pulled askew, and bunched up over the bars. */
export const usedTowelsOnRail = (area: Area): BufferGeometry => {
  const { x, z } = middleOf(area)
  const width = 0.6 * area.width
  /** One side of it, down to a hem that hangs lower at one end. */
  const side = (by: number, low: number, color: number, stripe = 0) =>
    surface(
      16,
      6,
      (u, v) => {
        const hem = low + stripe + 0.2 * (by > 0 ? u : 1 - u)
        const top = stripe ? hem + 0.04 : RAIL_TOP + 0.02
        const bunched = 1 - 0.15 * (stripe ? 0 : v)
        return [
          x + (u - 0.5) * width * bunched * Math.sign(by),
          hem + v * (top - hem),
          z + by + Math.sign(by) * 0.03 * Math.sin(u * 19 + 2 * v),
        ]
      },
      color,
    )
  return join([
    side(0.1, 0.3, USED_TOWEL),
    side(-0.1, 0.55, USED_TOWEL),
    side(0.104, 0.3, STRIPE, 0.06),
    side(0.104, 0.3, STRIPE, 0.14),
    surface(
      8,
      4,
      (u, v) => [
        x + (u - 0.5) * width * 0.85,
        RAIL_TOP +
          0.02 +
          (0.05 + 0.02 * Math.sin(u * 14)) * Math.sin(Math.PI * v),
        z + 0.1 * Math.cos(Math.PI * v),
      ],
      USED_TOWEL,
    ),
  ])
}
