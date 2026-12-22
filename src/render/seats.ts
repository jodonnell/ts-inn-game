import type { BufferGeometry } from "three"
import { pillow } from "./beds"
import { middleOf } from "./areas"
import {
  block,
  cover,
  cutout,
  rod,
  spindle,
  surface,
  varnished,
  WALNUT,
  type Area,
  type Corner,
  type Corner3,
} from "./shapes"

/*
 * What the manager and guests have to sit on.
 */

const GREEN = { cloth: 0x4a7a5c, light: 0x578a69 }
const MUSTARD = 0xe0a63f
const CREAM = 0xf4e6c8
const RUST = 0xb5503a

const inCloth = (shape: BufferGeometry) => cover(shape, "plain", 0.1)
const soft = (...args: Parameters<typeof block>) => inCloth(block(...args))

/** Where the parts of a daybed are that others go by. */
const daybedOn = ({ x, z, width, depth }: Area) => ({
  ...{ back: x + 0.07, front: x + width - 0.06 },
  ...{ north: z + 0.04, south: z + depth - 0.04 },
  ...{ arm: 0.17, armTop: 0.58 },
})

/**
 * A small sofa with its back to the west, as long as someone who lies on it. It
 * has cushions, the first of them to lay one's head on. See `daybedBlanket`.
 */
export const daybed = (area: Area): BufferGeometry[] => {
  const { x } = area
  const { back, front, north, south, arm, armTop } = daybedOn(area)
  const seat = { low: 0.16, cushion: 0.29, top: 0.45 }
  const arms = [north, south - arm]
  const half = (south - north - 2 * arm) / 2
  return [
    varnished(
      block(
        {
          x: back,
          z: north + 0.02,
          width: front - back - 0.03,
          depth: south - north - 0.04,
        },
        0.1,
        0.08,
        WALNUT.dark,
        0,
      ),
    ),
    ...[back + 0.05, front - 0.08].flatMap((east) =>
      [north + 0.07, south - 0.07].map((at) =>
        varnished(
          spindle(
            { x: east, z: at },
            [
              [0.025, 0],
              [0.04, 0.1],
            ],
            WALNUT.dark,
            8,
          ),
          true,
        ),
      ),
    ),
    soft(
      {
        x: back,
        z: north + 0.02,
        width: front - back - 0.02,
        depth: south - north - 0.04,
      },
      seat.low,
      seat.cushion - seat.low,
      GREEN.cloth,
      0.03,
    ),
    // Its back, with a round top
    soft(
      { x: back, z: north, width: 0.2, depth: south - north },
      seat.low,
      0.66,
      GREEN.cloth,
      0.09,
    ),
    ...arms.map((at) =>
      soft(
        { x: back + 0.02, z: at, width: front - back - 0.02, depth: arm },
        seat.low,
        armTop - seat.low,
        GREEN.cloth,
        0.075,
      ),
    ),
    // Two cushions to sit on, and to lie on both
    ...[0, 1].map((i) =>
      soft(
        {
          x: back + 0.16,
          z: north + arm + i * half + 0.005,
          width: front - back - 0.17,
          depth: half - 0.01,
        },
        seat.cushion,
        seat.top - seat.cushion,
        GREEN.light,
        0.05,
      ),
    ),
    pillow(x + 0.58, north + arm + 0.2, {
      ...{ bottom: seat.top + 0.025, tip: 0.2 },
      ...{ size: [0.5, 0.36, 0.15], color: MUSTARD },
    }),
    pillow(x + 0.4, south - arm - 0.22, {
      ...{ bottom: seat.top + 0.02, turn: 1.9, tip: 0.95 },
      ...{ size: [0.36, 0.32, 0.13], color: CREAM },
    }),
  ]
}

/** Where a spot of a blanket is, from 0 to 1 to the right and up. */
export type LayFlat = (u: number, v: number) => Corner3

/** The blanket that lies on a daybed. */
export const daybedBlanket = (lie: LayFlat) =>
  surface(16, 24, lie, (u) =>
    [1, 3, 6].includes(Math.floor(u * 8)) ? CREAM : RUST,
  )

/** Over the south arm near its front, and down both sides of it. */
export const overArm = (area: Area): LayFlat => {
  const { front, south, arm: wide, armTop: top } = daybedOn(area)
  const from = south - wide
  const [inner, outer] = [0.12, 0.3]
  const length = inner + wide + outer
  return (u, v) => {
    // From outside, up, over and down to the seat
    const gone = v * length
    const over = Math.min(wide, Math.max(0, gone - outer))
    const down = Math.max(0, outer - gone) + Math.max(0, gone - outer - wide)
    const bend = 0.035 * Math.sin((Math.PI * over) / wide)
    const out = gone < outer ? 0.012 : gone > outer + wide ? -0.012 : 0
    return [
      front - 0.42 + u * 0.34 + 0.006 * Math.sin(v * 9),
      top + 0.006 - down + bend,
      from + wide - over + out,
    ]
  }
}

const TEAL = { cloth: 0x2f6f73, light: 0x3c8286, piping: 0xd9b978 }

const piping = (through: readonly Corner3[], steps?: number) =>
  inCloth(rod(through, 0.011, TEAL.piping, steps))

/** A round button that faces south. */
const button = ([x, y, z]: Corner3, radius: number) =>
  inCloth(
    spindle(
      { x: 0, z: 0 },
      [
        [radius, 0],
        [0.7 * radius, 0.5 * radius],
        [0, 0.7 * radius],
      ],
      ...([TEAL.piping, 6] as const),
    )
      .rotateX(Math.PI / 2)
      .translate(x, y, z),
  )

/** How thick the back of a couch is at its foot, and the lowest it is seen at */
const BACK = { thick: 0.17, hidden: 0.42 }

/** The back of a couch, this wide and high, with round shoulders. */
const couchBack = (
  { x, z, width }: Omit<Area, "depth">,
  { low, shoulder, top }: Record<"low" | "shoulder" | "top", number>,
  arm: number,
): BufferGeometry[] => {
  const round = BACK.thick / 2
  const heightAt = (east: number) => {
    const aside = Math.min(1, Math.abs((2 * (east - x)) / width - 1))
    return shoulder + (top - shoulder) * (1 - aside ** 7) ** 0.45
  }
  // Up its front, over the top and down behind it
  const over = 6
  const frame = surface(
    14,
    over + 2,
    (u, v) => {
      // Closer together at the shoulders, where it bends
      const east = x + width * (0.5 - 0.5 * Math.cos(Math.PI * u))
      const row = Math.round(v * (over + 2)) - 1
      if (row < 0) return [east, low, z + BACK.thick]
      if (row > over) return [east, low, z]
      const turn = (Math.PI * row) / over
      return [
        east,
        heightAt(east) - round + round * Math.sin(turn),
        z + round + round * Math.cos(turn),
      ]
    },
    TEAL.cloth,
  )

  // Buttons pull the padding in, and folds run from each to the next.
  const from = x + arm - 0.02
  const inner = width - 2 * arm + 0.04
  const across = Math.max(2, Math.round(inner / 0.27))
  const down = 2
  const topAt = (east: number) => heightAt(east) - 0.055
  const padding = (u: number, v: number): Corner3 => {
    const [p, q] = [u * across, v * down]
    const puff = Math.sqrt(
      Math.abs(Math.sin(Math.PI * (p + q)) * Math.sin(Math.PI * (p - q))),
    )
    const edge = Math.min(1, 8 * Math.min(u, 1 - u, 1 - v))
    const east = from + u * inner
    return [
      east,
      BACK.hidden + v * (topAt(east) - BACK.hidden),
      z + BACK.thick - 0.012 + edge * (0.022 + 0.045 * puff),
    ]
  }
  const buttons = [
    ...Array.from({ length: across - 1 }, (_, i) => [i + 1, 1]),
    ...Array.from({ length: across }, (_, i) => [i + 0.5, 1.5]),
  ].map(([p, q]) => button(padding(p / across, q / down), 0.017))

  const bends = 8
  const edge = Array.from({ length: bends + 1 }, (_, i): Corner3 => {
    const east = from + (i / bends) * inner
    return [east, topAt(east) + 0.012, z + BACK.thick - 0.003]
  })
  return [
    inCloth(frame),
    inCloth(surface(4 * across, 4 * down, padding, TEAL.light)),
    ...buttons,
    piping(edge, 12),
  ]
}

/** An arm that rolls over at its top, with its middle at this x. */
const rolledArm = (
  x: number,
  { back, front }: Readonly<{ back: number; front: number }>,
  { low, top }: Readonly<{ low: number; top: number }>,
): BufferGeometry[] => {
  const [roll, half] = [0.092, 0.065]
  const middle = top - roll
  const under = Math.acos(half / roll)
  const bends = 12
  const outline: Corner[] = [
    [x + half, low],
    ...Array.from({ length: bends + 1 }, (_, i): Corner => {
      const turn = -under + (i / bends) * (Math.PI + 2 * under)
      return [x + roll * Math.cos(turn), middle + roll * Math.sin(turn)]
    }),
    [x - half, low],
  ]
  const last = outline.length - 1
  return [
    inCloth(
      surface(
        1,
        last,
        (u, v) => {
          const [east, height] = outline[Math.round(v * last)]
          return [east, height, front - u * (front - back)]
        },
        TEAL.cloth,
      ),
    ),
    inCloth(cutout(outline, front - 0.01, 0.01, TEAL.cloth)),
    piping(
      outline.map(([east, height]) => [east, height, front]),
      last,
    ),
    button([x, middle, front], 0.03),
  ]
}

/** To sit on: higher in its middle, and piped along the edges one sees. */
const cushion = (area: Area, bottom: number, top: number) => {
  const { x, z, width, depth } = area
  const [east, south, seam] = [x + width - 0.012, z + depth - 0.008, top - 0.02]
  return [
    soft(area, bottom, top - bottom, TEAL.light, 0.05),
    inCloth(
      surface(
        6,
        5,
        (u, v) => {
          const rise = (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 4)
          return [
            x + 0.03 + u * (width - 0.06),
            top - 0.004 + 0.03 * rise,
            z + depth - 0.03 - v * (depth - 0.06),
          ]
        },
        TEAL.light,
      ),
    ),
    piping(
      [
        [x + 0.012, seam, south],
        [east, seam, south],
      ],
      1,
    ),
  ]
}

/**
 * To wait on, with its back to the north: a low frame on turned feet, a
 * buttoned back, arms that roll over, and a cushion to sit on for each.
 */
const couch = (area: Area, cushions: number): BufferGeometry[] => {
  const [x, z] = [area.x + 0.06, area.z + 0.05]
  const [width, depth] = [area.width - 0.12, area.depth - 0.14]
  const seat = { low: 0.14, cushion: 0.29, top: 0.45 }
  const [arm, armTop, top] = [0.17, 0.6, 0.84]
  const each = (width - 2 * arm) / cushions
  return [
    ...[x + 0.08, x + width - 0.08].flatMap((east) =>
      [z + 0.08, z + depth - 0.08].map((at) =>
        varnished(
          spindle(
            { x: east, z: at },
            [
              [0.025, 0],
              [0.04, 0.15],
            ],
            ...([WALNUT.dark, 8] as const),
          ),
          true,
        ),
      ),
    ),
    soft(
      { x: x + 0.02, z: z + 0.02, width: width - 0.04, depth: depth - 0.04 },
      ...([seat.low, seat.cushion - seat.low, TEAL.cloth, 0.03] as const),
    ),
    ...couchBack(
      { x, z, width },
      { low: seat.low, shoulder: armTop - 0.08, top },
      arm,
    ),
    ...[x + arm / 2, x + width - arm / 2].flatMap((middle) =>
      rolledArm(
        middle,
        { back: z + 0.04, front: z + depth - 0.012 },
        { low: seat.low, top: armTop },
      ),
    ),
    ...Array.from({ length: cushions }, (_, i) =>
      cushion(
        {
          ...{ x: x + arm + i * each + 0.005, width: each - 0.01 },
          ...{ z: z + 0.16, depth: depth - 0.17 },
        },
        seat.cushion,
        seat.top,
      ),
    ).flat(),
  ]
}

export const settee = (area: Area) => couch(area, 2)

/** It looks east, as if a settee for one had been turned. */
export const armchair = ({ x, z, width, depth }: Area) =>
  couch({ x: -z - depth, z: x, width: depth, depth: width }, 1).map((shape) =>
    shape.rotateY(Math.PI / 2),
  )

/** A wooden chair that looks north, pushed up to a desk and turned a little. */
export const chair = (area: Area): BufferGeometry[] => {
  const { x } = middleOf(area)
  const z = area.z + 0.36
  const [half, seat, top] = [0.2, 0.44, 0.9]
  const leg = (right: number, down: number, height: number, lean: number) =>
    varnished(
      rod(
        [
          [right, 0, down + lean],
          [right, height, down],
        ],
        0.022,
        WALNUT.body,
        1,
      ),
      true,
    )
  const ladder = [0.6, 0.72, 0.83].map((bottom) =>
    varnished(
      block(
        { x: -half, z: half - 0.012, width: 2 * half, depth: 0.024 },
        bottom,
        0.06,
        WALNUT.front,
        0,
      ),
    ),
  )
  return [
    ...[-half, half].flatMap((right) => [
      leg(right, -half, seat, -0.015),
      leg(right, half, top, 0.03),
    ]),
    ...ladder,
    // Under the seat
    ...[-half - 0.01, half - 0.01].map((at) =>
      varnished(
        block(
          { x: -half, z: at, width: 2 * half, depth: 0.02 },
          seat - 0.13,
          0.1,
          WALNUT.body,
          0,
        ),
      ),
    ),
    varnished(
      block(
        {
          x: -half - 0.03,
          z: -half - 0.03,
          width: 2 * half + 0.06,
          depth: 2 * half + 0.05,
        },
        seat - 0.04,
        0.04,
        WALNUT.front,
        0.015,
      ),
    ),
    soft(
      {
        x: -half + 0.01,
        z: -half,
        width: 2 * half - 0.02,
        depth: 2 * half - 0.05,
      },
      seat,
      0.045,
      RUST,
      0.02,
    ),
  ].map((shape) => shape.rotateY(-0.2).translate(x, 0, z))
}
