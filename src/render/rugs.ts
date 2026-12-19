import type { BufferGeometry } from "three"
import type { Rug } from "@/src/sim/world"
import { inset } from "./areas"
import { block, cover, flat, type Area, type Corner } from "./shapes"

/*
 * Rugs, woven of flat pieces that lie over one another. People walk over them,
 * and mud must be as easy to see on one as on the boards: none is brown.
 */

/** The highest that any part of one is, in tiles. */
export const RUG_HEIGHT = 0.016
/** How thick the rug itself is, and then each piece that lies on it. */
const CLOTH = 0.01
const LAYER = 0.0008

const rectangle = ({ x, z, width, depth }: Area): Corner[] => [
  [x, z],
  [x + width, z],
  [x + width, z + depth],
  [x, z + depth],
]

const lozenge = (
  x: number,
  z: number,
  wide: number,
  deep: number,
): Corner[] => [
  [x - wide / 2, z],
  [x, z - deep / 2],
  [x + wide / 2, z],
  [x, z + deep / 2],
]

/** A woven flower of eight petals, as wide and as deep as this. */
const star = (
  x: number,
  z: number,
  wide: number,
  deep = wide,
  notch = 0.55,
): Corner[] =>
  Array.from({ length: 16 }, (_, i) => {
    const out = i % 2 ? notch : 1
    const turn = (i * Math.PI) / 8
    return [
      x + (out * wide * Math.cos(turn)) / 2,
      z + (out * deep * Math.sin(turn)) / 2,
    ]
  })

type Colors = Readonly<{
  edge: number
  line: number
  border: number
  field: number
  motif: number
  heart: number
}>

const FRINGE = { length: 0.07, color: 0xe2cfa6 }

/** Tassels at both ends, west and east: so close that they are one strip. */
const fringe = ({ x, z, width, depth }: Area) =>
  [x, x + width - FRINGE.length].map((west) =>
    flat(
      rectangle({ x: west, z, width: FRINGE.length, depth }),
      CLOTH / 2,
      FRINGE.color,
    ),
  )

/**
 * How wide lines are at least, in tiles. Anything thinner is under two pixels
 * on a plain screen, and breaks up into dots that swim as the view moves.
 */
const LINE = 0.06

/** The same lozenge, this much further in on every side. */
const within = (
  [x, z, wide, deep]: readonly [number, number, number, number],
  by: number,
) => {
  const share = 1 - (2 * by * Math.hypot(wide, deep)) / (wide * deep)
  return [x, z, wide * share, deep * share] as const
}

/**
 * A rug with a border around its field, and so many medallions in a row along
 * it. A border this wide also has lozenges in it, if it is `beaded`.
 */
const woven = (
  area: Area,
  colors: Colors,
  medallions: number,
  isBeaded: boolean,
) => {
  const body = {
    ...area,
    x: area.x + FRINGE.length,
    width: area.width - 2 * FRINGE.length,
  }
  const at = (layer: number) => CLOTH + layer * LAYER
  const piece = (corners: readonly Corner[], layer: number, color: number) =>
    flat(corners, at(layer), color)
  const band = isBeaded ? 0.2 : 0.11
  const border = LINE + band + LINE
  const field = inset(body, border)
  const middle = field.z + field.depth / 2
  const each = field.width / medallions
  const tall = Math.min(field.depth, each) * 0.82

  /** Lozenges along the middle of the border. */
  const along = (length: number) => Math.round(length / 0.42)
  const row = inset(body, LINE + band / 2)
  const [across, down] = [along(row.width), along(row.depth)]
  const beads = [
    ...Array.from({ length: across + 1 }, (_, i) => i / across).flatMap(
      (share) =>
        [row.z, row.z + row.depth].map(
          (z) => [row.x + share * row.width, z] as const,
        ),
    ),
    ...Array.from({ length: down - 1 }, (_, i) => (i + 1) / down).flatMap(
      (share) =>
        [row.x, row.x + row.width].map(
          (x) => [x, row.z + share * row.depth] as const,
        ),
    ),
  ]
  return [
    block(body, 0.001, CLOTH - 0.001, colors.edge, 0),
    piece(rectangle(inset(body, LINE)), 1, colors.border),
    ...(isBeaded ? beads : []).map(([x, z]) =>
      piece(lozenge(x, z, 0.18, 0.12), 2, colors.line),
    ),
    piece(rectangle(inset(field, -LINE)), 3, colors.line),
    cover(piece(rectangle(field), 4, colors.field), "sprigs", 0),
    ...Array.from({ length: medallions }, (_, i) => {
      const x = field.x + (i + 0.5) * each
      const wide = Math.min(each * 0.92, tall * 1.5)
      const place = [x, middle, wide, tall] as const
      const [outer, inner] =
        medallions > 1
          ? [lozenge(...place), lozenge(...within(place, LINE))]
          : [
              star(...place, 0.84),
              // More, as its line is thinner where it bends in
              star(x, middle, wide - 3 * LINE, tall - 3 * LINE, 0.84),
            ]
      return [
        piece(outer, 5, colors.line),
        piece(inner, 5.5, colors.border),
        piece(star(x, middle, tall * 0.46), 6, colors.motif),
        piece(star(x, middle, tall * 0.22), 7, colors.heart),
      ]
    }).flat(),
    // A flower in each corner
    ...[0.12, 0.88].flatMap((east) =>
      [0.2, 0.8].map((south) =>
        piece(
          star(
            field.x +
              (medallions > 1
                ? east / medallions + (east > 0.5 ? 1 - 1 / medallions : 0)
                : east) *
                field.width,
            field.z + south * field.depth,
            0.2,
          ),
          5,
          colors.motif,
        ),
      ),
    ),
    ...fringe(area),
  ]
}

const RUNNER: Colors = {
  ...{ edge: 0x1d4347, line: 0xbfae80, border: 0x2b5f62 },
  ...{ field: 0x4a8580, motif: 0xc79c58, heart: 0x8f4540 },
}
const CARPET: Colors = {
  ...{ edge: 0x2c4a66, line: 0xe9d2a4, border: 0x3d6484 },
  ...{ field: 0xa54b4a, motif: 0xe9b65c, heart: 0x2c4a66 },
}

const KILIM: Colors = {
  ...{ edge: 0x3a3558, line: 0xeed9ae, border: 0x8a3f3c },
  ...{ field: 0x3f6f78, motif: 0xe2a951, heart: 0xb4513f },
}

/** Striped towelling, beside a bath. */
const mat = (area: Area) => [
  block(area, 0.001, CLOTH - 0.001, 0x5f9ab5, 0),
  ...[0.12, 0.8].map((share) =>
    flat(
      rectangle({
        ...area,
        z: area.z + share * area.depth,
        depth: 0.08 * area.depth,
      }),
      CLOTH + LAYER,
      0xf7f3ea,
    ),
  ),
]

const CARPET_RUN = {
  ...{ edge: 0x24493f, line: 0xdcc88f, field: 0x6a9778 },
  ...{ motif: 0xe3cf98, heart: 0x2f6454 },
}

/**
 * The outline of a carpet, this much further in. One area comes `down` from the
 * north to the east end of the one `along` the floor.
 */
const outline = (areas: readonly Area[], by: number): Corner[] => {
  const [down, along] = areas.map((area) => inset(area, by))
  const [west, east] = [along.x, along.x + along.width]
  const [north, south] = [along.z, along.z + along.depth]
  return [
    [west, north],
    [down.x, north],
    [down.x, down.z],
    [east, down.z],
    [east, south],
    [west, south],
  ]
}

/**
 * A carpet that shows the way around a corner. Its areas are one piece: one
 * `down` from the north, and then the one `along` the floor that it ends at.
 */
export const carpetShapes = (areas: readonly Area[]): BufferGeometry[] => {
  const { edge, line, field, motif, heart } = CARPET_RUN
  const at = (layer: number) => CLOTH + layer * LAYER
  const spots = areas.flatMap(({ x, z, width, depth }, i) => {
    const isLong = width > depth
    // The last one has the corner in it, with a flower of its own.
    const length = Math.max(width, depth)
    const count = Math.round(length / 1.1)
    const step = (length - Math.min(width, depth)) / Math.max(1, count - 1)
    const first = Math.min(width, depth) / 2
    const isLast = i === areas.length - 1
    return Array.from({ length: count }, (_, n) => {
      const on = first + n * (isLast ? step : length / count)
      return isLong
        ? { x: x + on, z: z + depth / 2 }
        : { x: x + width / 2, z: z + on }
    })
  })
  return [
    ...areas.map((area) => block(area, 0.001, CLOTH - 0.001, edge, 0)),
    flat(outline(areas, LINE + 0.03), at(1), line),
    cover(flat(outline(areas, 2 * LINE + 0.03), at(2), field), "sprigs", 0),
    ...spots.flatMap(({ x, z }) => [
      flat(star(x, z, 0.4), at(3), motif),
      flat(star(x, z, 0.2), at(4), heart),
    ]),
  ]
}

/** Stiff bristles in broad ribs, to wipe one's feet on. */
const doormat = (area: Area) => {
  const inner = inset(area, 0.09)
  const ribs = 7
  const each = inner.depth / ribs
  return [
    block(area, 0.001, CLOTH - 0.001, 0x4d5c63, 0),
    ...Array.from({ length: ribs }, (_, i) =>
      flat(
        rectangle({ ...inner, z: inner.z + i * each, depth: each }),
        CLOTH + LAYER,
        i % 2 ? 0x75868b : 0x8f9fa2,
      ),
    ),
  ]
}

type Own = Exclude<Rug["kind"], "carpet">

const RUGS: Readonly<Record<Own, (area: Area) => BufferGeometry[]>> = {
  runner: (area) => woven(area, RUNNER, Math.round(area.width / 1.3), false),
  rug: (area) => woven(area, CARPET, 1, true),
  ...{ mat, doormat },
  kilim: (area) => woven(area, KILIM, 2, false),
}

export const rugShapes = (kind: Own, area: Area) => RUGS[kind](area)

/** All the rugs of a room. Its carpets are one piece: see `carpetShapes`. */
export const rugsOf = (
  rugs: readonly Readonly<{ kind: Rug["kind"]; area: Area }>[],
): BufferGeometry[] => {
  const carpets = rugs.filter(({ kind }) => kind === "carpet")
  return [
    ...rugs.flatMap(({ kind, area }) =>
      kind === "carpet" ? [] : rugShapes(kind, area),
    ),
    ...(carpets.length > 0
      ? carpetShapes(carpets.map(({ area }) => area))
      : []),
  ]
}
