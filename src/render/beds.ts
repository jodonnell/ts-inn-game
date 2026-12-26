import type { BufferGeometry } from "three"
import type { Condition } from "./condition"
import {
  block,
  BRASS,
  cover,
  cutout,
  join,
  MAHOGANY,
  polished,
  puffAt,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
  type Corner3,
} from "@/src/shared/render/shapes"

import { aged } from "./wear"

/*
 * A bed, with its head to the north: made, or as someone left it. Whether it
 * needs making must be plain from across the room.
 */

const SHEET = 0xfdf9f0
const CREASE = 0xe9e4da
const PILLOW = 0xffffff
/** The colours of guests' beds, and of the managers'. */
const BURGUNDY = { padding: 0x8b2f3a, quilt: [0x8c303d, 0x933542, 0x852b38] }
const OLIVE = { padding: 0x66703a, quilt: [0x68723b, 0x6f7941, 0x616b36] }
const GOLD = 0xcf9a45
const LINING = 0xf3dfb6
/** The cloth of a bare mattress, and its stripes. */
const TICKING = { cloth: 0xe6dcc3, stripe: 0x7388a6 }

/** How high the mattress is, and how far in from the area its sides are. */
const MATTRESS = { top: 0.56, side: 0.13, head: 0.14, foot: 0.16 }

/** How high something stands on one, on its quilt. */
export const ON_BED = MATTRESS.top + 0.08

const frame = ({ x, z, width, depth }: Area, padding: number) => {
  const [west, east] = [x + 0.08, x + width - 0.08]
  const [north, south] = [z + 0.08, z + depth - 0.09]
  const post = (at: number, down: number, top: number) =>
    polished(
      spindle(
        { x: at, z: down },
        [
          [0.045, 0],
          [0.05, 0.03],
          [0.032, 0.07],
          [0.032, top - 0.13],
          [0.045, top - 0.115],
          [0.03, top - 0.1],
          [0.054, top - 0.07],
          [0.058, top - 0.045],
          [0.045, top - 0.01],
          [0, top + 0.01],
        ],
        BRASS,
        12,
      ),
    )
  /** A board between two posts, whose top swings up in its middle. */
  const board = (
    down: number,
    [bottom, side, middle]: readonly [number, number, number],
    thick: number,
  ) => {
    const top = Array.from({ length: 13 }, (_, i): Corner => {
      const share = i / 12
      const swing = 0.5 - 0.5 * Math.cos(share * 2 * Math.PI)
      return [
        west + (east - west) * share,
        side + (middle - side) * swing ** 1.4,
      ]
    })
    return [
      varnished(
        cutout(
          [[west, bottom], [east, bottom], ...top.toReversed()],
          down,
          thick,
          MAHOGANY.body,
        ),
      ),
      polished(
        rod(
          top
            .filter((_, i) => i % 2 === 0)
            .map(([at, up]) => [at, up, down + thick / 2]),
          0.036,
          BRASS,
          12,
        ),
      ),
    ]
  }
  /**
   * Padding on the headboard, drawn in by buttons, with folds from each of them
   * to the next.
   */
  const tufted = () => {
    const [from, to] = [west + 0.07, east - 0.07]
    const across = Math.max(2, Math.round((to - from) / 0.26))
    const down = 2
    const [low, side, high] = [0.5, 0.74, 0.91]
    return cover(
      surface(
        4 * across,
        4 * down,
        (u, v) => {
          const [p, q] = [u * across, v * down]
          const puff = puffAt(p, q)
          const rim = Math.min(1, 8 * Math.min(u, 1 - u, 1 - v))
          const swing = 0.5 - 0.5 * Math.cos(u * 2 * Math.PI)
          const top = side + (high - side) * swing ** 1.4
          return [
            from + u * (to - from),
            low + v * (top - low),
            north + 0.022 + rim * (0.016 + 0.04 * puff),
          ]
        },
        padding,
      ),
      ...(["plain", 0] as const),
    )
  }
  const rail = (at: number) =>
    varnished(
      block(
        { x: at - 0.025, z: north, width: 0.05, depth: south - north },
        0.2,
        0.18,
        MAHOGANY.body,
        0.015,
      ),
    )
  return [
    ...board(north - 0.02, [0.3, 0.8, 0.97], 0.04),
    tufted(),
    ...board(south - 0.02, [0.2, 0.48, 0.58], 0.04),
    ...[post(west, north, 1.02), post(east, north, 1.02)],
    ...[post(west, south, 0.72), post(east, south, 0.72)],
    ...[rail(west), rail(east)],
    block(
      {
        x: x + MATTRESS.side,
        z: z + MATTRESS.head,
        width: width - 2 * MATTRESS.side,
        depth: depth - MATTRESS.head - MATTRESS.foot,
      },
      0.3,
      MATTRESS.top - 0.3,
      SHEET,
      0.07,
    ),
  ]
}

/** Rounder than a box and squarer than a ball. */
const plump = (value: number) => Math.sign(value) * Math.abs(value) ** 0.45

/** A pillow around this spot, turned by so much and tipped up at its back. */
export const pillow = (
  x: number,
  z: number,
  {
    bottom = MATTRESS.top - 0.02,
    turn = 0,
    tip = 0.16,
    size = [0.7, 0.44, 0.19],
    color = PILLOW,
  }: Readonly<{
    bottom?: number
    turn?: number
    tip?: number
    size?: Corner3
    color?: number
  }> = {},
) => {
  const [width, depth, height] = size
  return surface(
    20,
    8,
    (u, v) => {
      const [way, rise] = [-u * 2 * Math.PI, (v - 0.5) * Math.PI]
      const out = Math.max(0, Math.cos(rise)) ** 0.6
      const [right, ahead] = [plump(Math.cos(way)), -plump(Math.sin(way))]
      // Its sides are drawn in between its corners, which are thin.
      const corner = Math.abs(right * ahead) * out ** 2
      const drawn = 0.93 + 0.07 * corner
      const thin = 1 - 0.55 * corner
      return [
        (width / 2) * right * out * drawn,
        (height / 2) * Math.sin(rise) * thin,
        (depth / 2) * ahead * out * drawn,
      ]
    },
    color,
  )
    .rotateX(tip)
    .rotateY(turn)
    .translate(x, bottom + height / 2, z)
}

/** The colour of each part of a guest's quilt, all but the same. */
const patchwork = (column: number, row: number) =>
  BURGUNDY.quilt[(column + 2 * row) % BURGUNDY.quilt.length]

/** What an old quilt was mended with. */
const REMNANTS = [0x66713f, 0xb0813c, 0x55707c]
/** The same, once some of its parts were replaced with whatever there was. */
const mendedPatchwork = (column: number, row: number) => {
  const which = (5 * column + 11 * row + column * row) % 13
  return REMNANTS[which] ?? patchwork(column, row)
}
const patchworkOf = (condition?: Condition) =>
  condition === "worn" ? mendedPatchwork : patchwork

/**
 * All of a bed in one. An old one has a book under a foot and dull brass, while its
 * linen is as white as any: that is seen to.
 */
const joinBed = (shapes: readonly BufferGeometry[], condition?: Condition) =>
  // They are the same in every state of a bed.
  join(condition === "worn" ? aged(shapes, 4, { isOdd: false }) : shapes)

/** How deep the seams of a quilt are: not down to the mattress. */
const SEAM = 0.02

const quilted = (shape: BufferGeometry) => cover(shape, "sprigs", 0)

type Cover = Readonly<{
  /** How many patches go across its quilt and along it. */
  patches: readonly [across: number, along: number]
  patch: (column: number, row: number) => number
  blanket: number
  hem: number
  /** Whether it bends along the bed, and not only across it. */
  isSoft?: boolean
  /** In how many strips each patch bends across the bed, if not as ever. */
  strips?: number
}>

/** Where a quilt ends on a bed, and how it hangs, with the bed's top under it. */
export const quiltOn = ({ x, z, width, depth }: Area) => ({
  middle: x + width / 2,
  flat: width / 2 - MATTRESS.side + 0.015,
  hang: 0.26,
  top: MATTRESS.top + 0.018,
  head: z + 0.78,
  foot: z + depth - MATTRESS.foot + 0.005,
})

/**
 * Where a spot of a quilt lies on a bed: across it from -1 to 1, hanging down at
 * both sides, so far south, and so far off the bed.
 */
export type Lay = (aside: number, down: number, lift: number) => Corner3

/** How it lies on a bed that is made. */
export const smoothOn = (area: Area): Lay => {
  const { middle, flat, hang, top } = quiltOn(area)
  return (aside, down, lift) => {
    const out = aside * (flat + hang)
    const over = Math.max(0, Math.abs(out) - flat)
    const fold = over > 0 ? 0.012 * Math.sin(down * 17) : 0
    return [
      middle + Math.sign(out) * (Math.min(flat, Math.abs(out)) + lift + fold),
      top + lift - over - (over > 0 ? 0 : 0.012 * Math.abs(aside) ** 6),
      down,
    ]
  }
}

/** A quilt pulled up, with its sheet folded over. */
const quiltShapes = (area: Area, look: Cover, lie: Lay) => {
  const { head, foot } = quiltOn(area)
  const [across, along] = look.patches
  const strip = (
    [from, to]: readonly [number, number],
    lift: number | ((u: number, v: number) => number),
    color: number | ((u: number, v: number) => number),
    rows = 1,
  ) =>
    surface(
      across * (look.strips ?? 4),
      rows,
      (u, v) =>
        lie(
          2 * u - 1,
          to + (from - to) * v,
          typeof lift === "number" ? lift : lift(u, v),
        ),
      color,
    )
  const { flat, hang } = quiltOn(area)
  /**
   * Full in the middle of each diamond, and sewn down along its edges. Where it
   * hangs, right against the mattress, it is as thick all over.
   */
  const stuffing = (u: number, v: number) =>
    SEAM *
    Math.max(0, 1 - ((Math.abs(2 * u - 1) * (flat + hang)) / flat) ** 8) *
    (Math.sqrt(
      Math.abs(
        Math.sin(Math.PI * (u * across + v * along)) *
          Math.sin(Math.PI * (u * across - v * along)),
      ),
    ) -
      1)
  return [
    quilted(
      strip(
        [head, foot],
        stuffing,
        (u, v) => look.patch(Math.floor(u * across), Math.floor(v * along)),
        look.isSoft ? 24 : 16,
      ),
    ),
    // The sheet folded over it, and a blanket over its foot
    strip([head - 0.02, head + 0.17], 0.014, SHEET, look.isSoft ? 5 : 1),
    strip([head + 0.13, head + 0.145], 0.0165, look.blanket),
    strip(
      [foot - 0.34, foot - 0.06],
      ...([0.012, look.blanket, look.isSoft ? 7 : 1] as const),
    ),
    strip([foot - 0.31, foot - 0.28], 0.0145, look.hem),
    strip([foot - 0.12, foot - 0.09], 0.0145, look.hem),
  ]
}

/** Whether a bed lacks the pillow that is drawn by itself, and how it is kept. */
type Look = Readonly<{ lacking?: boolean; condition?: Condition }>

/** The pillow of a made bed that can be out of it: the one on the right. */
export const madePillow = ({ x, z, width }: Area) =>
  pillow(x + width - 0.55, z + 0.37)

/** The same where it lies on an unmade one. */
export const unmadePillow = ({ x, z }: Area) =>
  pillow(x + 0.62, z + 1.12, { turn: -0.95, tip: -0.06 })

/** The quilt of a guest's bed. */
const quiltOf = (condition?: Condition): Cover => ({
  ...{ patches: [7, 4], patch: patchworkOf(condition) },
  ...{ blanket: GOLD, hem: 0x7a2733 },
})

/** A guest's bed that people sleep in. Its quilt is apart, as it lies over them. */
export const sleptInBed = (
  area: Area,
  { lacking = false, condition }: Look = {},
) =>
  joinBed(
    [
      ...frame(area, BURGUNDY.padding),
      pillow(area.x + 0.55, area.z + 0.37),
      ...(lacking ? [] : [madePillow(area)]),
    ],
    condition,
  )

/** The quilt of a guest's bed, to lie over whoever is under it. */
export const guestQuilt = (area: Area, lie: Lay, condition?: Condition) =>
  joinBed(
    quiltShapes(area, { ...quiltOf(condition), isSoft: true, strips: 8 }, lie),
    condition,
  )

/** A guest's bed, as it should be, with its pillows straight. */
export const makeBed = (
  area: Area,
  { lacking = false, condition }: Look = {},
) => {
  const { x, z, width } = area
  return joinBed(
    [
      ...frame(area, BURGUNDY.padding),
      pillow(x + 0.55, z + 0.37),
      ...(lacking ? [] : [madePillow(area)]),
      pillow(x + width / 2, z + 0.57, {
        ...{ tip: 0.5, color: GOLD, size: [0.42, 0.34, 0.15] },
        bottom: MATTRESS.top + 0.04,
      }),
      ...quiltShapes(area, quiltOf(condition), smoothOn(area)),
    ],
    condition,
  )
}

/**
 * A guest's bed without its linen: the striped mattress, the pillows straight, and the
 * quilt folded over the foot.
 */
export const stripBed = (
  area: Area,
  { lacking = false, condition }: Look = {},
) => {
  const { x, z, width, depth } = area
  const { top, side, head, foot } = MATTRESS
  const [wide, long] = [width - 2 * side - 0.08, depth - head - foot - 0.08]
  const stripes = 27
  const south = z + depth - foot
  const fold = (index: number, color: number) =>
    block(
      {
        ...{ x: x + side + 0.05 + 0.02 * index, z: south - 0.46 },
        ...{ width: width - 2 * side - 0.1 - 0.04 * index, depth: 0.4 },
      },
      ...([top + 0.01 + 0.065 * index, 0.065, color, 0.03] as const),
    )
  return joinBed(
    [
      ...frame(area, BURGUNDY.padding),
      surface(
        stripes,
        1,
        (u, v) => [
          x + side + 0.04 + u * wide,
          top + 0.008,
          south - 0.04 - v * long,
        ],
        (u) =>
          Math.floor(u * stripes) % 3 === 1 ? TICKING.stripe : TICKING.cloth,
      ),
      pillow(x + 0.55, z + 0.37),
      ...(lacking ? [] : [madePillow(area)]),
      fold(0, BURGUNDY.quilt[0]),
      fold(1, BURGUNDY.quilt[1]),
      fold(2, GOLD),
    ],
    condition,
  )
}

/** The manager's, for one. Its quilt is apart, as they sleep under it. */
export const ownBed = (area: Area) =>
  join([
    ...frame(area, OLIVE.padding),
    pillow(area.x + area.width / 2, area.z + 0.37, {
      size: [0.62, 0.42, 0.19],
    }),
  ])

/** The quilt of the manager's bed, in colours that no guest's has. */
export const ownQuilt = (area: Area, lie: Lay) => {
  const { quilt } = OLIVE
  const look: Cover = {
    ...{ patches: [5, 4], blanket: 0xb98838, hem: 0x4b5428, isSoft: true },
    patch: (column, row) => quilt[(column + row * 2) % quilt.length],
  }
  return join(quiltShapes(area, look, lie))
}

/**
 * As someone left it: the quilt thrown back in a heap, which slides off to the
 * floor, the sheet creased and bare, and the pillows anywhere.
 */
export const unmakeBed = (
  area: Area,
  { lacking = false, condition }: Look = {},
) => {
  const { x, z, width, depth } = area
  const { top } = MATTRESS
  const edge = x + width - MATTRESS.side
  /** Where the quilt hangs, outside the rail whatever its folds do. */
  const hang = x + width - 0.026
  const [head, foot] = [z + 0.62, z + depth - MATTRESS.foot - 0.02]
  /** Creases that run away from the heap. */
  const crease = (right: number, down: number) =>
    0.014 * Math.sin(right * 13 + down * 9) +
    0.01 * Math.sin(right * 6 - down * 21)
  const sheet = surface(
    22,
    22,
    (u, v) => {
      const right = x + MATTRESS.side + 0.05 + u * (width - 0.36)
      const down = foot - v * (foot - z - MATTRESS.head - 0.04)
      const rim = Math.min(1, 12 * Math.min(u, 1 - u, v, 1 - v))
      return [right, top + 0.005 + rim * (0.02 + crease(right, down)), down]
    },
    (u, v) =>
      crease(x + u * width, foot - v * depth) < -0.006 ? CREASE : SHEET,
  )
  /**
   * Across it from its edge on the bed to the one on the floor, and from its
   * foot to its head, where its lining shows.
   */
  const heap = (u: number, v: number) => {
    const ragged = 0.1 * Math.sin(v * 5.2 + 0.6) + 0.02 * Math.sin(v * 13)
    // Its corner at the foot is round: a sharp one would look like a spike.
    const start = x + 0.92 + ragged - 0.2 * (1 - v) + 0.3 * (1 - v) ** 5
    const along = u * (edge - start + 0.48)
    const right = Math.min(edge, start + along)
    const over = Math.max(0, start + along - edge)
    const swell = Math.sin(Math.PI * Math.min(1, u * 1.35)) ** 0.8
    const ridges =
      0.5 + 0.28 * Math.sin(u * 15 + v * 7) + 0.22 * Math.sin(v * 17 - u * 6)
    const high = over > 0 ? 0 : swell * (0.07 + 0.2 * ridges)
    const out = Math.min(1, over / 0.1)
    return [
      right + out * (hang - edge + 0.018 * Math.sin(v * 19 + over * 4)),
      Math.max(0.03, top + 0.03 + high - over * 1.18),
      foot +
        // Past the end of the mattress at that side, up to the post
        0.028 * Math.min(1, Math.max(0, (right - edge + 0.3) / 0.15)) -
        v * (foot - head) +
        0.05 * Math.sin(u * 7) * Math.sin(Math.PI * v) -
        0.12 * u * v,
    ] as const
  }
  return joinBed(
    [
      ...frame(area, BURGUNDY.padding),
      sheet,
      pillow(x + 0.58, z + 0.42, { turn: 0.5, tip: 0.1 }),
      ...(lacking ? [] : [unmadePillow(area)]),
      quilted(
        surface(30, 24, heap, (u, v) =>
          patchworkOf(condition)(Math.floor(u * 6), Math.floor(v * 5)),
        ),
      ),
      // Its lining, where the end at the head is turned back
      ...[0, 1].map((layer) =>
        surface(
          24,
          5,
          (u, v) => {
            const [right, up, down] = heap(u * 0.97, 0.99 - 0.17 * (1 - v))
            const roll = Math.sin(Math.PI * (0.12 + 0.88 * v))
            return [
              right,
              up + 0.012 + (0.075 - 0.03 * layer) * roll,
              down - 0.02 + 0.03 * layer,
            ]
          },
          layer ? LINING : 0xf8ecd2,
        ),
      ),
    ],
    condition,
  )
}
