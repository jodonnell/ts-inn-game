import type { BufferGeometry } from "three"
import type { Fixture, Furniture, RoomMap, Standing } from "@/src/sim/world"
import { inset, middleOf } from "./areas"
import { basin, bath, toilet, towelRail } from "./bathroom"
import { ownBed } from "./beds"
import type { Condition } from "./condition"
import { flowers, pottedPlant } from "./foliage"
import { bagCan, bigBin, trashCan } from "./bins"
import {
  barCounter,
  barSink,
  barTable,
  bottles,
  barStool,
  jukebox,
} from "./barRoom"
import { coatStand, games, luggageCart, umbrella } from "./lobbyThings"
import {
  armchair,
  chair,
  daybed,
  deskChair,
  seatPatches,
  settee,
} from "./seats"
import {
  block,
  BRASS,
  cover,
  cutout,
  glazed,
  MAHOGANY,
  polished,
  raised,
  rod,
  spindle,
  turnedSouth,
  varnished,
  WALNUT,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"

import {
  cooker,
  board,
  cupboard,
  pass,
  rack,
  sink,
  stool,
  toaster,
  trash,
  trayShelf,
} from "./kitchen"
import { stored } from "./stored"
import { stove } from "./stove"
import { generator, pallet } from "./generator"
import { scrubber } from "./scrubber"
import { rainBarrel } from "./rainBarrel"
import { shelves } from "./storeShelves"
import { larder, linens, storeChest, towelShelves } from "./supplies"
import { dryer, MACHINE_TOP, washer } from "./washing"
import { aged, isInCloth, seedOf, threadbare, withered } from "./wear"

/*
 * Everything that stands on the floor. Each piece keeps inside its area, with
 * its back to the north, where its wall is, or to the west if it says so.
 */

/** Stairs are drawn as a whole, and not each side of them for itself: see stairs.ts. */
export type Piece = Exclude<Furniture["kind"], "stairs"> | Standing["kind"]

type Placed = Omit<Furniture, "kind"> & Readonly<{ kind: Piece }>

/** The furniture of a room that is drawn piece by piece. */
export const piecesOf = ({ furniture }: Pick<RoomMap, "furniture">): Placed[] =>
  furniture.flatMap(({ kind, ...area }) =>
    kind === "stairs" ? [] : [{ ...area, kind }],
  )

const LEATHER = 0x8c5a34

type Wood = typeof WALNUT

/** How high things stand that are put on these. */
export const TOPS = {
  ...{ cabinet: 0.82, desk: 0.88, wardrobe: 1.6, nightstand: 0.58 },
  ...{ bureau: 0.76, "writing-desk": 0.78, table: 0.4 },
  ...{ counter: 0.98, barsink: 0.82 },
} satisfies Partial<Record<Piece, number>>

/** How high things are that sunlight in the air ends at, if they fill its way. */
export const SOLID: Partial<Record<Piece | Fixture["type"], number>> = {
  ...TOPS,
  ...{ bed: 0.57, bath: 0.58, stove: 0.8, coatstand: 1.35 },
  ...{ linens: 1.62, towels: 1.62, washer: MACHINE_TOP, dryer: MACHINE_TOP },
}

const wood = (...args: Parameters<typeof block>) => varnished(block(...args))
const upright = (...args: Parameters<typeof block>) =>
  varnished(block(...args), true)

/** A turned foot under a corner, this wide at most. */
const foot = (
  x: number,
  z: number,
  top: number,
  radius: number,
  color: number,
) =>
  varnished(
    spindle(
      { x, z },
      [
        [0.5 * radius, 0],
        [0.65 * radius, 0.12 * top],
        [0.55 * radius, 0.25 * top],
        [radius, 0.7 * top],
        [0.75 * radius, 0.88 * top],
        [radius, top],
      ],
      color,
      10,
    ),
    true,
  )

/** A foot in each corner of an area. */
const feet = (area: Area, top: number, radius: number, color: number) => {
  const { x, z, width, depth } = inset(area, radius)
  return [x, x + width].flatMap((east) =>
    [z, z + depth].map((south) => foot(east, south, top, radius, color)),
  )
}

/** A small round knob on something that faces south at this z. */
const knob = (x: number, y: number, z: number, radius = 0.03) =>
  polished(
    turnedSouth(
      [x, y, z],
      [
        [0.35 * radius, 0],
        [0.4 * radius, 0.7 * radius],
        [radius, 1.2 * radius],
        [0.75 * radius, 1.7 * radius],
        [0, 1.9 * radius],
      ],
      BRASS,
      8,
    ),
  )

/** A panel on the south side, from its left to its right. */
const front = (
  [from, to]: readonly [number, number],
  z: number,
  [bottom, top]: readonly [number, number],
  color: number,
  turned = false,
) =>
  varnished(
    raised(
      { x: from, z, width: to - from, depth: 0.03 },
      bottom,
      top - bottom,
      color,
      "south",
      0.022,
    ),
    turned,
  )

/** A panel on the east side, from its back to its front. */
const side = (
  [from, to]: readonly [number, number],
  x: number,
  [bottom, top]: readonly [number, number],
  color: number,
) =>
  varnished(
    raised(
      { x, z: from, width: 0.02, depth: to - from },
      bottom,
      top - bottom,
      color,
      "east",
      0.03,
    ),
    true,
  )

/** The wavy rail under a chest, between its feet. */
const apron = (
  from: number,
  to: number,
  z: number,
  top: number,
  color: number,
) => {
  const steps = 12
  const edge = Array.from({ length: steps + 1 }, (_, i): Corner => {
    const share = i / steps
    const wave = 0.5 + 0.5 * Math.cos(share * 4 * Math.PI)
    const x = from + (to - from) * share
    return [x, top - 0.02 - 0.045 * wave]
  })
  return varnished(cutout([...edge, [to, top], [from, top]], z, 0.03, color))
}

/** Two short drawers over two long ones, on turned feet. */
const chest = (area: Area) => {
  const { body, front: pale, dark }: Wood = WALNUT
  const x = area.x + 0.07
  const z = area.z + 0.03
  const [width, depth] = [area.width - 0.14, 0.8 * area.depth]
  const face = z + depth
  const [top, bottom] = [TOPS.cabinet, 0.2]
  const middle = x + width / 2
  const edges = [x + 0.07, x + width - 0.07] as const
  const rows = [
    [0.235, 0.4],
    [0.425, 0.575],
  ] as const
  return [
    wood(
      { x: x - 0.04, z, width: width + 0.08, depth: depth + 0.05 },
      top - 0.055,
      0.055,
      pale,
      0.025,
    ),
    wood(
      { x: x - 0.015, z, width: width + 0.03, depth: depth + 0.02 },
      top - 0.085,
      0.03,
      dark,
      0,
    ),
    upright({ x, z, width, depth }, bottom, top - 0.085 - bottom, body, 0.02),
    ...rows.map((row) => front(edges, face, row, pale)),
    ...rows.flatMap(([low, high]) =>
      [0.24, 0.76].map((share) =>
        knob(x + share * width, (low + high) / 2, face + 0.028),
      ),
    ),
    ...(
      [
        [edges[0], middle - 0.012],
        [middle + 0.012, edges[1]],
      ] as const
    ).flatMap((half) => [
      front(half, face, [0.6, 0.71], pale),
      knob((half[0] + half[1]) / 2, 0.655, face + 0.028, 0.025),
    ]),
    side([z + 0.08, face - 0.08], x + width, [bottom + 0.06, top - 0.14], pale),
    apron(x + 0.08, x + width - 0.08, face - 0.035, bottom + 0.01, body),
    ...feet({ x, z, width, depth }, bottom + 0.01, 0.055, dark),
  ]
}

/**
 * Where guests are received, as long as its area: panelled all along the front,
 * with a shelf for letters at the left end of its back.
 */
const desk = (area: Area) => {
  const { body, front: pale, dark }: Wood = MAHOGANY
  const { x: left, z, width: whole } = area
  const x = left + 0.06
  const width = whole - 0.12
  const depth = 0.86
  const face = z + depth
  const top = TOPS.desk
  // Low, or it would hide the keys of who stands behind it
  const tall = 0.17
  const shelf = { bottom: top, top: top + tall, depth: 0.2 }
  const shelved = Math.min(width, 0.88)
  const panels = Math.max(2, Math.round(width / 0.86))
  const panel = (width - 0.06) / panels
  const slots = 5
  const slot = (shelved - 0.06) / slots
  const letters = [0xf6ead2, 0xe9d3b0, 0xdfe6ea, 0xf3c9b8]
  return [
    // The top, thick and round at its edge
    wood(
      { x: x - 0.05, z, width: width + 0.1, depth: depth + 0.08 },
      top - 0.075,
      0.075,
      pale,
      0.036,
    ),
    // A gilt line around the body
    polished(
      block(
        { x: x - 0.012, z, width: width + 0.024, depth: depth + 0.012 },
        top - 0.105,
        0.018,
        BRASS,
        0,
      ),
    ),
    upright({ x, z, width, depth }, 0.08, top - 0.14, body, 0.02),
    wood(
      { x: x - 0.025, z, width: width + 0.05, depth: depth + 0.025 },
      0,
      0.1,
      dark,
      0.02,
    ),
    ...Array.from({ length: panels }, (_, i) => {
      const from = x + 0.03 + i * panel
      const span = [from + 0.03, from + panel - 0.03] as const
      return front(span, face, [0.17, top - 0.16], pale, true)
    }),
    side([z + 0.08, face - 0.06], x + width, [0.17, top - 0.16], pale),
    // Brass along its foot. None is higher up: anything like a key there would
    // be taken for a room's.
    polished(
      block(
        { x: x - 0.035, z, width: width + 0.07, depth: depth + 0.035 },
        ...([0.095, 0.035, BRASS, 0.014] as const),
      ),
    ),
    // Letters in their slots
    wood(
      { x, z, width: shelved, depth: shelf.depth },
      shelf.top - 0.03,
      0.03,
      pale,
      0.012,
    ),
    wood(
      { x: x + 0.01, z, width: shelved - 0.02, depth: 0.03 },
      shelf.bottom,
      tall - 0.02,
      dark,
      0,
    ),
    ...Array.from({ length: slots + 1 }, (_, i) =>
      upright(
        { x: x + 0.02 + i * slot, z, width: 0.02, depth: shelf.depth - 0.015 },
        shelf.bottom - 0.01,
        tall - 0.015,
        body,
        0,
      ),
    ),
    ...Array.from({ length: slots }, (_, i) =>
      block(
        {
          x: x + 0.055 + i * slot,
          z: z + 0.06 + 0.02 * (i % 2),
          width: slot - 0.05,
          depth: 0.03,
        },

        shelf.bottom,
        0.07 + 0.02 * ((i * 2) % 3),
        letters[i % letters.length],
        0,
      ),
    ),
  ]
}

/** Two tall doors of two panels each, under a cornice. */
const wardrobeAtBack = (area: Area) => {
  const { body, front: pale, dark }: Wood = MAHOGANY
  const x = area.x + 0.1
  const z = area.z + 0.04
  const [width, depth] = [area.width - 0.2, 0.8 * area.depth]
  const face = z + depth
  const [bottom, top] = [0.12, TOPS.wardrobe]
  const middle = x + width / 2
  const doors = [
    [x + 0.09, middle - 0.012],
    [middle + 0.012, x + width - 0.09],
  ] as const
  const step = (
    out: number,
    low: number,
    tall: number,
    color: number,
    edge = 0.012,
  ) =>
    wood(
      { x: x - out, z, width: width + 2 * out, depth: depth + out },
      low,
      tall,
      color,
      edge,
    )
  return [
    step(0.075, top - 0.05, 0.05, pale, 0.02),
    step(0.045, top - 0.1, 0.05, dark),
    step(0.015, top - 0.15, 0.05, pale),
    upright(
      { x, z, width, depth },
      bottom + 0.06,
      top - 0.2 - bottom,
      body,
      0.02,
    ),
    step(0.03, bottom, 0.12, dark, 0.02),
    // Posts at its front corners
    ...[x + 0.035, x + width - 0.035].map((at) =>
      varnished(
        spindle(
          { x: at, z: face - 0.005 },
          [
            [0.038, 0.24],
            [0.038, 0.32],
            [0.024, 0.36],
            [0.032, 0.8],
            [0.024, 1.3],
            [0.038, 1.34],
            [0.038, top - 0.15],
          ],
          pale,
          8,
        ),
        true,
      ),
    ),
    ...doors.flatMap(([from, to]) => [
      upright(
        { x: from, z: face - 0.01, width: to - from, depth: 0.035 },
        0.27,
        top - 0.45,
        pale,
        0,
      ),
      front([from + 0.07, to - 0.07], face + 0.022, [0.36, 0.72], body, true),
      front(
        [from + 0.07, to - 0.07],
        face + 0.022,
        [0.82, top - 0.26],
        body,
        true,
      ),
    ]),
    ...[-0.05, 0.05].flatMap((by) => [
      knob(middle + by, 0.8, face + 0.025, 0.034),
      polished(
        block(
          { x: middle + by - 0.014, z: face + 0.02, width: 0.028, depth: 0.01 },
          0.66,
          0.08,
          BRASS,
          0,
        ),
      ),
    ]),
    side([z + 0.08, face - 0.07], x + width, [0.33, 0.75], pale),
    side([z + 0.08, face - 0.07], x + width, [0.83, top - 0.24], pale),
    ...feet(
      { x: x - 0.02, z, width: width + 0.04, depth: depth + 0.02 },
      bottom + 0.01,
      0.075,
      dark,
    ),
  ]
}

/** One that is deeper than it is wide has its back to the west. */
const wardrobe = (area: Area) => {
  const { x, z, width, depth } = area
  if (width >= depth) return wardrobeAtBack(area)
  return wardrobeAtBack({ x: 0, z: 0, width: depth, depth: width }).map(
    (shape) => shape.rotateY(Math.PI / 2).translate(x, 0, z + depth),
  )
}

/** A drawer over a low shelf, on four turned legs. */
const nightstand = (area: Area) => {
  const { body, front: pale, dark }: Wood = WALNUT
  const { x: middle } = middleOf(area)
  const [width, depth] = [0.62, 0.5]
  const x = middle - width / 2
  const z = area.z + 0.04
  const face = z + depth
  const top = TOPS.nightstand
  return [
    wood(
      { x: x - 0.035, z, width: width + 0.07, depth: depth + 0.04 },
      top - 0.045,
      0.045,
      pale,
      0.02,
    ),
    wood({ x, z, width, depth }, top - 0.23, 0.19, body, 0.015),
    front([x + 0.06, x + width - 0.06], face, [top - 0.205, top - 0.075], pale),
    knob(middle, top - 0.14, face + 0.028),
    side([z + 0.06, face - 0.05], x + width, [top - 0.205, top - 0.075], pale),
    wood(
      { x: x + 0.03, z: z + 0.03, width: width - 0.06, depth: depth - 0.06 },
      0.12,
      0.03,
      pale,
      0,
    ),
    ...feet({ x, z, width, depth }, top - 0.22, 0.038, dark),
  ]
}

/** What a desk to write at is made of, and how high it is. */
type Writing = Readonly<{
  wood: Wood
  top: number
  /** How far it comes out, of the depth of its place. */
  out: number
  /** How high the room for knees is, under its drawer. */
  knees: number
}>

/** To write at: a drawer over the knees, and three beside them. */
const pedestalDesk = (area: Area, { wood: look, top, out, knees }: Writing) => {
  const { body, front: pale, dark } = look
  const [x, z] = [area.x + 0.06, area.z + 0.03]
  const [width, depth] = [area.width - 0.12, out * area.depth]
  const face = z + depth
  const [east, pedestal] = [x + width - 0.03, 0.75]
  const west = { from: x + 0.03, to: east - pedestal }
  const rows = [
    [0.16, 0.34],
    [0.365, 0.505],
    [0.53, 0.65],
  ] as const
  const edges = [east - pedestal + 0.05, east - 0.05] as const
  const drawer = [knees + 0.02, top - 0.07] as const
  return [
    wood({ x, z, width, depth: depth + 0.04 }, top - 0.05, 0.05, pale, 0.02),
    cover(
      block(
        { x: x + 0.1, z: z + 0.1, width: width - 0.2, depth: depth - 0.16 },
        top - 0.004,
        0.006,
        0x7a2f38,
        0,
      ),
      "plain",
      0.3,
    ),
    // Over the knees
    wood(
      { x: west.from, z, width: west.to - west.from, depth },
      knees,
      top - 0.045 - knees,
      body,
      0.012,
    ),
    front([west.from + 0.08, west.to - 0.04], face, drawer, pale),
    knob(
      (west.from + west.to) / 2 + 0.02,
      (drawer[0] + drawer[1]) / 2,
      face + 0.028,
      Math.min(0.025, (drawer[1] - drawer[0]) / 2 - 0.004),
    ),
    wood(
      { x: west.from + 0.04, z, width: west.to - west.from, depth: 0.03 },
      0.2,
      0.4,
      dark,
      0,
    ),
    ...[z + 0.05, face - 0.05].map((south) =>
      foot(west.from + 0.05, south, knees + 0.01, 0.045, dark),
    ),
    // And beside them
    upright(
      { x: east - pedestal, z, width: pedestal, depth },
      0.1,
      top - 0.15,
      body,
      0.015,
    ),
    ...rows.flatMap((row) => [
      front(edges, face, row, pale),
      knob(
        (edges[0] + edges[1]) / 2,
        (row[0] + row[1]) / 2,
        face + 0.028,
        0.025,
      ),
    ]),
    side([z + 0.07, face - 0.06], east, [0.18, top - 0.13], pale),
    ...feet(
      { x: east - pedestal, z, width: pedestal, depth },
      0.11,
      0.05,
      dark,
    ),
  ]
}

const bureau = (area: Area) =>
  pedestalDesk(area, { wood: WALNUT, top: TOPS.bureau, out: 0.72, knees: 0.57 })

/**
 * How much of its place the desk of a guest room leaves free at the north end:
 * there are curtains there, or a door behind it that is to be seen.
 */
const DESK_GAP = 0.28

/**
 * A guest's, of the same wood as their bed and wardrobe, with its back to the
 * west and its drawers at the north end. It has more room for the knees of who
 * sits there.
 */
const writingDesk = ({ x, z, width, depth }: Area) =>
  pedestalDesk(
    { x: 0, z: 0, width: depth - DESK_GAP, depth: width },
    { wood: MAHOGANY, top: TOPS["writing-desk"], out: 0.86, knees: 0.64 },
  ).map((shape) => shape.rotateY(Math.PI / 2).translate(x, 0, z + depth))

/** A travelling trunk, with straps over its lid. */
const trunk = ({ x, z, width, depth }: Area) => {
  const body = {
    x: x + 0.06,
    z: z + 0.06,
    width: width - 0.12,
    depth: depth - 0.12,
  }
  const around = (by: number): Area => inset(body, -by)
  const band = (from: number, out: number): Area => ({
    ...{ ...around(out), z: z + from, depth: 0.07 },
  })
  return [
    cover(block(body, 0, 0.37, LEATHER, 0.03), "plain", 0.35),
    cover(block(around(0.01), 0.37, 0.15, 0x9c683f, 0.07), "plain", 0.35),
    ...[0.04, 0.33].map((bottom) =>
      wood(around(0.012), bottom, 0.05, WALNUT.dark, 0),
    ),
    ...[0.28, depth - 0.35].flatMap((from) => [
      cover(block(band(from, 0.02), 0.03, 0.505, 0x4d2f20, 0.03), "plain", 0.3),
      polished(
        block(
          {
            x: body.x + body.width + 0.015,
            z: z + from - 0.01,
            width: 0.02,
            depth: 0.09,
          },
          0.27,
          0.07,
          BRASS,
          0,
        ),
      ),
    ]),
    ...[body.z - 0.015, body.z + body.depth - 0.045].flatMap((south) =>
      [0.03, 0.31].map((bottom) =>
        polished(
          block(
            {
              x: body.x + body.width - 0.045,
              z: south,
              width: 0.06,
              depth: 0.06,
            },
            bottom,
            0.07,
            BRASS,
            0,
          ),
        ),
      ),
    ),
    // A handle on its end
    rod(
      [
        [x + width / 2 - 0.1, 0.24, z + depth - 0.06],
        [x + width / 2, 0.2, z + depth - 0.015],
        [x + width / 2 + 0.1, 0.24, z + depth - 0.06],
      ],
      0.014,
      0x4d2f20,
    ),
  ]
}

/** A tall pot with umbrellas and a stick in it. */
const umbrellas = (area: Area) => {
  const spot = middleOf(area)
  return [
    glazed(
      spindle(
        spot,
        [
          [0, 0],
          [0.15, 0],
          [0.16, 0.03],
          [0.14, 0.07],
          [0.175, 0.44],
          [0.2, 0.46],
          [0.2, 0.49],
          [0.165, 0.49],
          [0.15, 0.3],
          [0, 0.3],
        ],
        0xe9eef0,
        20,
      ),
    ),
    ...[0.13, 0.4].map((height) =>
      glazed(
        spindle(
          spot,
          [
            [0.145 + 0.09 * (height - 0.07), height],
            [0.15 + 0.095 * (height - 0.04), height + 0.03],
          ],
          0x3c6f96,
          20,
        ),
      ),
    ),
    ...umbrella(spot, 0.12, 0.4, 0xb23a3a, 0xc98d4e),
    ...umbrella(spot, 0.14, 2.6, 0x2c4a6e, 0x5a301d),
    ...umbrella(spot, 0.1, 4.4, 0x3d6b4a, 0xc98d4e),
  ]
}

/** A low one, to put things down on from a settee. */
const table = (area: Area) => {
  const { body, front: pale, dark }: Wood = WALNUT
  const top = TOPS.table
  const under = inset(area, 0.16)
  return [
    wood(inset(area, 0.07), top - 0.045, 0.045, pale, 0.02),
    wood(under, top - 0.12, 0.075, body, 0),
    ...feet(inset(area, 0.13), top - 0.04, 0.045, dark),
  ]
}

/**
 * What people use or clean stays as it is, so that it is plain what it is and how
 * it is. What is stored is drawn as old as it is.
 */
const KEPT: readonly Piece[] = [
  ...(["bin", "can", "dumpster", "rail", "toilet", "bath", "basin"] as const),
  ...(["stove", "games", "washer", "dryer"] as const),
  ...(["trays", "toaster", "cooker", "sink", "rack", "trash"] as const),
  ...(["juicer", "griddle", "pass", "pot"] as const),
  ...(["ham", "cheese", "tomato", "board", "stool"] as const),
  ...(["bottles", "barsink", "counter", "barstool"] as const),
  ...(["bartable", "jukebox"] as const),
  // Its boards are straight, wherever it leans.
  ...(["shelves", "stored"] as const),
  // It is as old as it looks already, and what is built to it has to fit.
  "barrel",
]
const CUSHIONED: readonly Piece[] = ["settee", "armchair", "daybed"]

/** A piece of furniture as it was new, or as it has become. */
export const furnitureShapes = (
  kind: Piece,
  area: Area,
  condition: Condition,
): BufferGeometry[] => {
  const shapes = FURNITURE[kind](area)
  if (condition === "good" || KEPT.includes(kind)) return shapes
  const seed = seedOf(area)
  if (kind === "plant") return withered(shapes, seed)
  if (kind === "vase" || kind === "umbrellas") return shapes
  if (CUSHIONED.includes(kind)) {
    // Its feet are of wood, and all the rest is cloth.
    const old = aged(shapes, seed, { isOdd: false }).map((shape) =>
      isInCloth(shape) ? threadbare(shape, 0.16) : shape,
    )
    return [...old, ...seatPatches(kind, area)]
  }
  // Nothing odd about shelves, as it would look like something on them
  // A chair is moved about, and every other piece has a foot that is too short.
  return aged(shapes, seed, {
    isOdd: kind in TOPS || kind === "desk-chair",
    isPropped: kind in TOPS && (kind === "wardrobe" || seed % 2 === 0),
  })
}

export const FURNITURE: Readonly<
  Record<Piece, (area: Area) => BufferGeometry[]>
> = {
  ...{ cabinet: chest, desk, wardrobe, nightstand, trunk, umbrellas },
  ...{ toilet, bath, basin, daybed, bureau, chair, settee, armchair, table },
  ...{
    stove,
    games,
    coatstand: coatStand,
    bin: trashCan,
    dumpster: bigBin,
    can: bagCan,
  },
  ...{ rail: towelRail, linens, towels: towelShelves, larder, washer, dryer },
  ...{ chest: storeChest, shelves, barrel: rainBarrel },
  ...{ generator, fuel: pallet, scrubber },
  ...{ trays: trayShelf, toaster, cooker, sink, rack, trash },
  ...{ juicer: cupboard, griddle: cupboard, pass, pot: cupboard },
  ...{ ham: cupboard, cheese: cupboard, tomato: cupboard, board, stool },
  ...{ bottles, barsink: barSink, counter: barCounter, barstool: barStool },
  ...{ bartable: barTable, jukebox },
  ...{ "writing-desk": writingDesk, "desk-chair": deskChair },
  bed: (area) => [ownBed(area)],
  plant: (area) =>
    pottedPlant(middleOf(area), 0, Math.min(1.02, 1.2 * area.width)),
  cart: luggageCart,
  vase: (area) => flowers(middleOf(area), 0, 1.02),
  stored,
}
