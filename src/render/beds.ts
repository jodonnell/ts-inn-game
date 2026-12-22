import type { BufferGeometry } from "three"
import {
  block,
  cover,
  cutout,
  join,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
  type Corner3,
} from "./shapes"

/*
 * A bed, with its head to the north: made, or as someone left it. Whether it
 * needs making must be plain from across the room.
 */

const WOOD = { body: 0x74301f, front: 0x94442b, dark: 0x4f2016 }
const SHEET = 0xfdf9f0
const CREASE = 0xe9e4da
const PILLOW = 0xffffff
const QUILT = [0x3a877f, 0x4b9a90, 0x2f766f, 0x62aba0]
const HEM = 0xf3dfb6
const THROW = 0xe08566

/** How high the mattress is, and how far in from the area its sides are. */
const MATTRESS = { top: 0.56, side: 0.13, head: 0.14, foot: 0.16 }

const frame = ({ x, z, width, depth }: Area) => {
  const [west, east] = [x + 0.08, x + width - 0.08]
  const [north, south] = [z + 0.08, z + depth - 0.09]
  const middleX = (west + east) / 2
  const post = (at: number, down: number, top: number) =>
    varnished(
      spindle(
        { x: at, z: down },
        [
          [0.035, 0],
          [0.05, 0.05],
          [0.04, 0.12],
          [0.058, 0.16],
          [0.058, 0.4],
          [0.035, 0.44],
          [0.05, 0.5],
          [0.032, top - 0.14],
          [0.052, top - 0.1],
          [0.03, top - 0.07],
          [0.055, top - 0.035],
          [0.03, top],
          [0, top + 0.01],
        ],
        WOOD.front,
        12,
      ),
      true,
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
    // A panel on its front, as far from its edges all around
    const inset = top
      .slice(1, -1)
      .map(([at, up]): Corner => [
        at + 0.03 * Math.sign(middleX - at),
        up - 0.09,
      ])
    const [first, last] = [inset[0], inset.at(-1)!]
    return [
      varnished(
        cutout(
          [
            [first[0], bottom + 0.06],
            [last[0], bottom + 0.06],
            ...inset.toReversed(),
          ],
          down + thick,
          0.014,
          WOOD.front,
        ),
        true,
      ),
      varnished(
        cutout(
          [[west, bottom], [east, bottom], ...top.toReversed()],
          down,
          thick,
          WOOD.body,
        ),
      ),
      varnished(
        rod(
          top
            .filter((_, i) => i % 2 === 0)
            .map(([at, up]) => [at, up, down + thick / 2]),
          0.034,
          WOOD.front,
          12,
        ),
      ),
    ]
  }
  const rail = (at: number) =>
    varnished(
      block(
        { x: at - 0.025, z: north, width: 0.05, depth: south - north },
        0.2,
        0.18,
        WOOD.body,
        0.015,
      ),
    )
  return [
    ...board(north - 0.02, [0.3, 0.8, 0.97], 0.04),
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

/** The colour of each square of a patchwork quilt. */
const patchwork = (column: number, row: number) =>
  QUILT[(column * 5 + row * 3 + ((column * row) % 3)) % QUILT.length]

/** How deep the seams of a quilt are: not down to the mattress. */
const SEAM = 0.015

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
   * Full in the middle of each patch, and sewn down along its edges. Where it
   * hangs, right against the mattress, it is as thick all over.
   */
  const stuffing = (u: number, v: number) =>
    SEAM *
    Math.max(0, 1 - ((Math.abs(2 * u - 1) * (flat + hang)) / flat) ** 8) *
    (Math.sqrt(
      Math.abs(Math.sin(Math.PI * u * across) * Math.sin(Math.PI * v * along)),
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

/** Whether a bed lacks the pillow that is drawn by itself. */
type Lacking = Readonly<{ lacking?: boolean }>

/** The pillow of a made bed that can be out of it: the one on the right. */
export const madePillow = ({ x, z, width }: Area) =>
  pillow(x + width - 0.55, z + 0.37)

/** The same where it lies on an unmade one. */
export const unmadePillow = ({ x, z }: Area) =>
  pillow(x + 0.62, z + 1.12, { turn: -0.95, tip: -0.06 })

/** The quilt of a guest's bed. */
const GUEST_QUILT: Cover = {
  ...{ patches: [7, 4], patch: patchwork, blanket: THROW, hem: HEM },
}

/** A guest's bed that people sleep in. Its quilt is apart, as it lies over them. */
export const sleptInBed = (area: Area, { lacking = false }: Lacking = {}) =>
  join([
    ...frame(area),
    pillow(area.x + 0.55, area.z + 0.37),
    ...(lacking ? [] : [madePillow(area)]),
  ])

/** The quilt of a guest's bed, to lie over whoever is under it. */
export const guestQuilt = (area: Area, lie: Lay) =>
  join(quiltShapes(area, { ...GUEST_QUILT, isSoft: true, strips: 8 }, lie))

/** A guest's bed, as it should be, with its pillows straight. */
export const makeBed = (area: Area, { lacking = false }: Lacking = {}) => {
  const { x, z, width } = area
  return join([
    ...frame(area),
    pillow(x + 0.55, z + 0.37),
    ...(lacking ? [] : [madePillow(area)]),
    pillow(x + width / 2, z + 0.57, {
      ...{ tip: 0.5, color: THROW, size: [0.42, 0.34, 0.15] },
      bottom: MATTRESS.top + 0.04,
    }),
    ...quiltShapes(area, GUEST_QUILT, smoothOn(area)),
  ])
}

/** The manager's, for one. Its quilt is apart, as they sleep under it. */
export const ownBed = (area: Area) =>
  join([
    ...frame(area),
    pillow(area.x + area.width / 2, area.z + 0.37, {
      size: [0.62, 0.42, 0.19],
    }),
  ])

/** The quilt of the manager's bed, in colours that no guest's has. */
export const ownQuilt = (area: Area, lie: Lay) => {
  const quilt = [0xb5503a, 0xc4654a, 0xa34632]
  const look: Cover = {
    ...{ patches: [5, 4], blanket: 0x3b5a94, hem: 0xe9c46a, isSoft: true },
    patch: (column, row) => quilt[(column + row * 2) % quilt.length],
  }
  return join(quiltShapes(area, look, lie))
}

/**
 * As someone left it: the quilt thrown back in a heap, which slides off to the
 * floor, the sheet creased and bare, and the pillows anywhere.
 */
export const unmakeBed = (area: Area, { lacking = false }: Lacking = {}) => {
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
  return join([
    ...frame(area),
    sheet,
    pillow(x + 0.58, z + 0.42, { turn: 0.5, tip: 0.1 }),
    ...(lacking ? [] : [unmadePillow(area)]),
    quilted(
      surface(30, 24, heap, (u, v) =>
        patchwork(Math.floor(u * 6), Math.floor(v * 5)),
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
        layer ? HEM : 0xf8ecd2,
      ),
    ),
  ])
}
