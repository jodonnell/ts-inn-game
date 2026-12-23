import type { BufferGeometry } from "three"
import { pillow } from "./beds"
import { middleOf } from "./areas"
import {
  ball,
  block,
  cover,
  cutout,
  MAHOGANY,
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

const MUSTARD = 0xe0a63f
const CREAM = 0xf4e6c8
const RUST = 0x9a3a34

const inCloth = (shape: BufferGeometry) => cover(shape, "plain", 0.4)
const soft = (...args: Parameters<typeof block>) => inCloth(block(...args))

type Cloth = Readonly<{ cloth: number; light: number; piping: number }>
const OLIVE: Cloth = { cloth: 0x59622f, light: 0x6b753b, piping: 0xd9a24a }
/** Red, and shiny where it is sat on. */
const LEATHER: Cloth = { cloth: 0x86302b, light: 0xa03e35, piping: 0xd9a24a }

const piping = (through: readonly Corner3[], color: number, steps?: number) =>
  inCloth(rod(through, 0.011, color, steps))

/** A round button that faces south. */
const button = ([x, y, z]: Corner3, radius: number, color: number) =>
  inCloth(
    spindle(
      { x: 0, z: 0 },
      [
        [radius, 0],
        [0.7 * radius, 0.5 * radius],
        [0, 0.7 * radius],
      ],
      ...([color, 6] as const),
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
  look: Cloth,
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
    look.cloth,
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
  ].map(([p, q]) => button(padding(p / across, q / down), 0.017, look.piping))

  const bends = 8
  const edge = Array.from({ length: bends + 1 }, (_, i): Corner3 => {
    const east = from + (i / bends) * inner
    return [east, topAt(east) + 0.012, z + BACK.thick - 0.003]
  })
  return [
    inCloth(frame),
    inCloth(surface(4 * across, 4 * down, padding, look.light)),
    ...buttons,
    piping(edge, look.piping, 12),
  ]
}

/** An arm that rolls over at its top, with its middle at this x. */
const rolledArm = (
  x: number,
  { back, front }: Readonly<{ back: number; front: number }>,
  { low, top }: Readonly<{ low: number; top: number }>,
  look: Cloth,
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
        look.cloth,
      ),
    ),
    inCloth(cutout(outline, front - 0.01, 0.01, look.cloth)),
    piping(
      outline.map(([east, height]) => [east, height, front]),
      look.piping,
      last,
    ),
    button([x, middle, front], 0.03, look.piping),
  ]
}

/** To sit on: higher in its middle, and piped along the edges one sees. */
const cushion = (
  area: Area,
  { bottom, top, plump }: Record<"bottom" | "top" | "plump", number>,
  look: Cloth,
) => {
  const { x, z, width, depth } = area
  const [east, south, seam] = [x + width - 0.012, z + depth - 0.008, top - 0.02]
  return [
    soft(area, bottom, top - bottom, look.light, 0.05),
    inCloth(
      surface(
        6,
        5,
        (u, v) => {
          const rise = (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 4)
          return [
            x + 0.03 + u * (width - 0.06),
            top - 0.004 + plump * rise,
            z + depth - 0.03 - v * (depth - 0.06),
          ]
        },
        look.light,
      ),
    ),
    piping(
      [
        [x + 0.012, seam, south],
        [east, seam, south],
      ],
      look.piping,
      1,
    ),
  ]
}

type Couch = Readonly<{
  look: Cloth
  cushions: number
  /** How high its arms and back are. */
  armTop: number
  top: number
  /** How much higher its cushions are in their middle. */
  plump: number
  seat?: typeof SEAT
}>

/** How wide the arms of a couch are, and how high its seat is */
const ARM = 0.17
const SEAT = { low: 0.14, cushion: 0.29, top: 0.45 }
/** That of one that people sit on with their feet on the floor. */
const LOW_SEAT = { low: 0.12, cushion: 0.22, top: 0.355 }

/**
 * To sit on, with its back to the north: a low frame on turned feet, a
 * buttoned back, arms that roll over, and a cushion to sit on for each.
 */
const couch = (
  { x, z, width, depth }: Area,
  { look, cushions, armTop, top, plump, seat = SEAT }: Couch,
): BufferGeometry[] => {
  const each = (width - 2 * ARM) / cushions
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
      ...([seat.low, seat.cushion - seat.low, look.cloth, 0.03] as const),
    ),
    ...couchBack(
      { x, z, width },
      { low: seat.low, shoulder: armTop - 0.08, top },
      ARM,
      look,
    ),
    ...[x + ARM / 2, x + width - ARM / 2].flatMap((middle) =>
      rolledArm(
        middle,
        { back: z + 0.04, front: z + depth - 0.012 },
        { low: seat.low, top: armTop },
        look,
      ),
    ),
    ...Array.from({ length: cushions }, (_, i) =>
      cushion(
        {
          ...{ x: x + ARM + i * each + 0.005, width: each - 0.01 },
          ...{ z: z + 0.16, depth: depth - 0.17 },
        },
        { bottom: seat.cushion, top: seat.top, plump },
        look,
      ),
    ).flat(),
  ]
}

/** The same with its back to the west, where the area is. */
const couchToEast = ({ x, z, width, depth }: Area, how: Couch) =>
  couch({ x: -z - depth, z: x, width: depth, depth: width }, how).map((shape) =>
    shape.rotateY(Math.PI / 2),
  )

const IN_LOBBY = {
  ...{ look: LEATHER, armTop: 0.54, top: 0.8, plump: 0.02 },
  seat: LOW_SEAT,
}

/**
 * Where a seat in the lobby stands on its tiles, from its back to its front. It isn't
 * deep, as people's legs are short.
 */
const SPARE = { side: 0.06, back: 0.05, front: 0.2 }

const setteeOn = ({ x, z, width, depth }: Area): Area => ({
  ...{ x: x + SPARE.side, width: width - 2 * SPARE.side },
  ...{ z: z + SPARE.back, depth: depth - SPARE.back - SPARE.front },
})
const armchairOn = ({ x, z, width, depth }: Area): Area => ({
  ...{ x: x + SPARE.back, width: width - SPARE.back - SPARE.front },
  ...{ z: z + SPARE.side, depth: depth - 2 * SPARE.side },
})

export const settee = (area: Area) =>
  couch(setteeOn(area), { ...IN_LOBBY, cushions: 2 })

/** It looks east. */
export const armchair = (area: Area) =>
  couchToEast(armchairOn(area), { ...IN_LOBBY, cushions: 1 })

const PATCHES = [0x6f7a4a, 0xb58a4e, 0x55707a]
const THREAD = 0xf0dfb8
const STUFFING = 0xe9dcc0

/** A patch of other cloth with big stitches, which lies turned on this spot. */
const patch = (
  [x, y, z]: Corner3,
  size: number,
  turn: number,
  color: number,
): BufferGeometry[] => {
  const half = size / 2
  const stitch = (along: number, side: number, isAcross: boolean) => {
    const [wide, deep] = isAcross ? [0.012, 0.045] : [0.045, 0.012]
    const [right, down] = isAcross ? [along, side] : [side, along]
    return block(
      { x: right - wide / 2, z: down - deep / 2, width: wide, depth: deep },
      ...([0.004, 0.004, THREAD, 0] as const),
    )
  }
  return [
    block(
      { x: -half, z: -half, width: size, depth: size },
      ...([-0.02, 0.026, color, 0] as const),
    ),
    ...[-0.3, 0, 0.3].flatMap((share) =>
      [-half, half].flatMap((side) => [
        stitch(share * size, side, true),
        stitch(share * size, side, false),
      ]),
    ),
  ].map((shape) => shape.rotateY(turn).translate(x, y, z))
}

/** Where an old seat was mended, and where its stuffing comes out. */
export const seatPatches = (kind: string, area: Area): BufferGeometry[] => {
  if (kind !== "settee" && kind !== "armchair") return []
  const isWide = kind === "settee"
  const { x, z, width, depth } = isWide ? setteeOn(area) : armchairOn(area)
  const top = LOW_SEAT.top + IN_LOBBY.plump - 0.002
  const middle = { x: x + width / 2, z: z + depth / 2 }
  const color = PATCHES[Math.round(x + z) % PATCHES.length]
  const tuft = (right: number, down: number, up: number, size: number) =>
    ball({ x: right, z: down }, up, size, STUFFING, 0.7)
  const front = LOW_SEAT.cushion + 0.03
  return isWide
    ? [
        ...patch([x + 0.3 * width, top, middle.z + 0.12], 0.2, 0.25, color),
        ...patch(
          [x + 0.68 * width, top, middle.z + 0.02],
          ...([0.15, -0.4, PATCHES[1]] as const),
        ),
        ...[0, 0.05, 0.09].map((by, i) =>
          tuft(x + 0.6 * width + by, z + depth - 0.02, front, 0.03 - 0.005 * i),
        ),
      ]
    : [
        ...patch([middle.x + 0.12, top, middle.z + 0.04], 0.19, 0.3, color),
        ...[0, 0.05].map((by, i) =>
          tuft(x + width - 0.02, middle.z - 0.12 + by, front, 0.03 - 0.006 * i),
        ),
      ]
}

/** Where the parts of a daybed are that others go by. */
const daybedOn = ({ x, z, width, depth }: Area) => ({
  ...{ back: x + 0.07, front: x + width - 0.06 },
  ...{ north: z + 0.04, south: z + depth - 0.04 },
  ...{ arm: ARM, armTop: 0.58 },
})

/**
 * A small sofa with its back to the west, as long as someone who lies on it. It
 * has cushions, the first of them to lay one's head on. See `daybedBlanket`.
 */
export const daybed = (area: Area): BufferGeometry[] => {
  const { x } = area
  const { back, front, north, south, arm, armTop } = daybedOn(area)
  return [
    ...couchToEast(
      { x: back, z: north, width: front - back, depth: south - north },
      // Nearly flat, as a blanket lies on it with someone under it
      { look: OLIVE, cushions: 2, armTop, top: 0.8, plump: 0.008 },
    ),
    pillow(x + 0.58, north + arm + 0.2, {
      ...{ bottom: SEAT.top + 0.025, tip: 0.2 },
      ...{ size: [0.5, 0.36, 0.15], color: MUSTARD },
    }),
    pillow(x + 0.42, south - arm - 0.22, {
      ...{ bottom: SEAT.top + 0.02, turn: 1.9, tip: 0.95 },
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

/** A wooden chair with a cushion, which looks north from the middle of its seat. */
const ladderBack = (wood: typeof WALNUT, cloth: number): BufferGeometry[] => {
  const [half, seat, top] = [0.2, 0.44, 0.9]
  const leg = (right: number, down: number, height: number, lean: number) =>
    varnished(
      rod(
        [
          [right, 0, down + lean],
          [right, height, down],
        ],
        0.022,
        wood.body,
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
        wood.front,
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
          wood.body,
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
        wood.front,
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
      cloth,
      0.02,
    ),
  ]
}

/** One pushed up to a desk to its north, and turned a little. */
export const chair = (area: Area) =>
  ladderBack(WALNUT, RUST).map((shape) =>
    shape.rotateY(-0.2).translate(middleOf(area).x, 0, area.z + 0.36),
  )

/** One drawn up to the desk of a guest room, to its west. */
export const deskChair = ({ x, z }: Area) =>
  ladderBack(MAHOGANY, LEATHER.cloth).map((shape) =>
    shape.rotateY(Math.PI / 2).translate(x + 0.26, 0, z + 0.5),
  )
