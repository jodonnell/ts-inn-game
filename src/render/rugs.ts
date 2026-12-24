import type { BufferGeometry } from "three"
import type { Rug } from "@/src/sim/world"
import { inset } from "./areas"
import { block, flat, type Area, type Corner } from "./shapes"

/*
 * Rugs of thick felt with two gold lines around them, of flat pieces that lie
 * over one another. People walk over them, and mud must be as easy to see on one
 * as on the boards: none is as pale as it.
 */

/** The highest that any part of one is, in tiles. */
export const RUG_HEIGHT = 0.016
/** Lays something on top of any rug. */
export const onRug = (shape: BufferGeometry) =>
  shape.translate(0, RUG_HEIGHT + 0.002, 0)

/** How thick the rug itself is, and then each piece that lies on it. */
const CLOTH = 0.01
const LAYER = 0.0008

/**
 * How wide lines are at least, in tiles. Anything thinner is under two pixels
 * on a plain screen, and breaks up into dots that swim as the view moves.
 */
const LINE = 0.06

type Felt = Readonly<{ edge: number; line: number; field: number }>
const BURGUNDY: Felt = { edge: 0x642f33, line: 0xcf9d50, field: 0x833c40 }
const OLIVE: Felt = { edge: 0x474a30, line: 0xcf9d50, field: 0x636843 }

const rectangle = ({ x, z, width, depth }: Area): Corner[] => [
  [x, z],
  [x + width, z],
  [x + width, z + depth],
  [x, z + depth],
]

/** An area with round corners. */
const rounded = ({ x, z, width, depth }: Area, radius: number): Corner[] => {
  const bends = 8
  const [west, east] = [x + radius, x + width - radius]
  const [north, south] = [z + radius, z + depth - radius]
  const middles = [
    [east, south],
    [west, south],
    [west, north],
    [east, north],
  ]
  return middles.flatMap(([right, down], quarter) =>
    Array.from({ length: bends + 1 }, (_, i): Corner => {
      const turn = ((quarter + i / bends) * Math.PI) / 2
      return [right + radius * Math.cos(turn), down + radius * Math.sin(turn)]
    }),
  )
}

/** Half an oval, with its straight side along the north of its area. */
const halfRound = ({ x, z, width, depth }: Area, by: number): Corner[] => {
  const bends = 24
  return Array.from({ length: bends + 1 }, (_, i): Corner => {
    const turn = (i / bends) * Math.PI
    return [
      x + width / 2 + (width / 2 - by) * Math.cos(turn),
      z + by + (depth - 2 * by) * Math.sin(turn),
    ]
  })
}

/** Felt with two gold lines, in an outline that can be so much further in. */
const felt = (
  outline: (by: number) => readonly Corner[],
  { edge, line, field }: Felt,
) =>
  [edge, line, field, line, field].map((color, i) =>
    flat(outline(i * LINE), CLOTH + i * LAYER, color),
  )

const straight = (colors: Felt) => (area: Area) =>
  felt((by) => rectangle(inset(area, by)), colors)

/** How round the corners of a rug are. */
const ROUND = 0.5

/** Striped towelling, beside a bath. */
const mat = (area: Area) => [
  block(area, 0.001, CLOTH - 0.001, 0x8c9457, 0),
  ...[0.12, 0.8].map((share) =>
    flat(
      rectangle({
        ...area,
        z: area.z + share * area.depth,
        depth: 0.08 * area.depth,
      }),
      CLOTH + LAYER,
      0xf4ead2,
    ),
  ),
]

/**
 * The outline of a carpet, this much further in. One area comes `down` from the
 * north to the east end of the one `along` the floor.
 */
const cornered = (areas: readonly Area[], by: number): Corner[] => {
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
export const carpetShapes = (areas: readonly Area[]): BufferGeometry[] =>
  felt((by) => cornered(areas, by), BURGUNDY)

/** Stiff bristles in broad ribs, to wipe one's feet on. */
const doormat = (area: Area) => {
  const inner = inset(area, 0.09)
  const ribs = 7
  const each = inner.depth / ribs
  return [
    block(area, 0.001, CLOTH - 0.001, 0x3b2723, 0),
    ...Array.from({ length: ribs }, (_, i) =>
      flat(
        rectangle({ ...inner, z: inner.z + i * each, depth: each }),
        CLOTH + LAYER,
        i % 2 ? 0x5b3d33 : 0x6d4b3e,
      ),
    ),
  ]
}

type Own = Exclude<Rug["kind"], "carpet">

const RUGS: Readonly<Record<Own, (area: Area) => BufferGeometry[]>> = {
  runner: straight(BURGUNDY),
  rug: (area) => felt((by) => rounded(inset(area, by), ROUND - by), BURGUNDY),
  kilim: straight(OLIVE),
  ...{ mat, doormat },
  welcome: (area) => felt((by) => halfRound(area, by), BURGUNDY),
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
