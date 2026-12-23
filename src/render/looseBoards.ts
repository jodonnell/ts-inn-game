import type { BufferGeometry } from "three"
import type { Config } from "@/src/sim/config"
import type { Floor, RoomMap } from "@/src/sim/world"
import { areaOf, inset, middleOf, overlap } from "./areas"
import { randomFrom, wrap } from "./layout"
import { ACROSS, BOARD, laidBoards } from "./patterns"
import { block, cover, flat, surface, type Area, type Corner } from "./shapes"
import { doorPlaces } from "./walls"

/*
 * What is wrong with the boards of an old floor: some have come loose, or are bent, or
 * gone, or were made good with whatever was at hand. Each is one of the boards that the
 * floor is drawn with, in the open, and low enough to walk over.
 */

const KINDS = ["loose", "missing", "bent", "mended"] as const
type LooseBoard = Readonly<{ area: Area; kind: (typeof KINDS)[number] }>

/** One for so many square tiles of floor, and so far apart, in tiles. */
const EACH = 9
const APART = 1.5
const FEWEST = 3

const isOfBoards = ({ kind }: Floor) => kind !== "bathroom" && kind !== "street"

/** Every whole board of a floor, as `patterns.ts` lays them all over the inn. */
const boardsOf = (floor: Area): Area[] => {
  const rows = laidBoards()
  const first = Math.ceil(floor.z / BOARD)
  const count = Math.floor((floor.z + floor.depth) / BOARD) - first
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const row = first + i
    const start = Math.floor(floor.x / ACROSS.boards) - 1
    const times = Math.ceil(floor.width / ACROSS.boards) + 2
    return Array.from({ length: times }, (_, time) =>
      rows[wrap(row, rows.length)].map(({ from, to }): Area => ({
        ...{ x: (start + time) * ACROSS.boards + from, z: row * BOARD },
        ...{ width: to - from, depth: BOARD },
      })),
    ).flat()
  })
    .flat()
    .filter(
      ({ x, width }) => x >= floor.x && x + width <= floor.x + floor.width,
    )
}

export const looseBoardsIn = (room: RoomMap, config: Config): LooseBoard[] => {
  const { walls, furniture, fixtures, litter, scenery } = room
  const taken = [
    ...[walls, furniture, fixtures, scenery.rugs, scenery.standing].flat(),
    ...litter.flatMap(({ landsAt = [], ...thing }) =>
      [thing, ...landsAt].map((at) => ({ ...thing, ...at })),
    ),
  ].map((each) => areaOf(each, config))
  // The sills of its doors, and right in front of them
  const doors = doorPlaces(room, config).map(({ facing, wall, from, to }) => {
    const long = to - from
    return facing === "south" || facing === "north"
      ? { x: from, z: wall - 0.5, width: long, depth: 1 }
      : { x: wall - 0.5, z: from, width: 1, depth: long }
  })
  const floors = room.floors
    .filter(isOfBoards)
    .map((each) => areaOf(each, config))
  const random = randomFrom(
    Math.round((room.x * 3 + room.y * 17) / config.unitsPerTile) + 1,
  )
  random()
  const free = floors
    .flatMap(boardsOf)
    .filter((board) =>
      [...taken, ...doors].every(
        (other) => !overlap(inset(board, -0.04), other),
      ),
    )
    .map((area) => ({ area, by: random() }))
    .toSorted((one, other) => one.by - other.by)
  const size = floors.reduce((sum, { width, depth }) => sum + width * depth, 0)
  const wanted = Math.max(FEWEST, Math.round(size / EACH))
  const first = Math.floor(random() * KINDS.length)
  return free.reduce<LooseBoard[]>((chosen, { area }) => {
    if (chosen.length === wanted) return chosen
    const { x, z } = middleOf(area)
    const isApart = chosen.every((other) => {
      const there = middleOf(other.area)
      const isBeside = overlap(inset(area, -0.3), other.area)
      return !isBeside && Math.hypot(there.x - x, there.z - z) > APART
    })
    const kind = KINDS[(first + chosen.length) % KINDS.length]
    return isApart ? [...chosen, { area, kind }] : chosen
  }, [])
}

const DARK = 0x130d0b
/** The sides of the boards around a hole, and the beam under it. */
const HOLE = { north: 0x4b3529, west: 0x38271f, beam: 0x33241c }
/** Wood that was never varnished, or not for long. */
const NEW = 0xb28c62
const NAIL = 0x2b2523

const rectangle = ({ x, z, width, depth }: Area): Corner[] => [
  [x, z],
  [x + width, z],
  [x + width, z + depth],
  [x, z + depth],
]

/** What one sees between two boards: dark, with the sides of those behind it. */
const hole = ({ x, z, width, depth }: Area) => [
  flat(rectangle({ x, z, width, depth }), 0.0015, DARK),
  ...[0.3, 0.8]
    .map((share) => x + share * width - 0.05)
    .map((at) =>
      flat(rectangle({ x: at, z, width: 0.1, depth }), 0.002, HOLE.beam),
    ),
  flat(rectangle({ x, z, width: 0.03, depth }), 0.0025, HOLE.west),
  flat(rectangle({ x, z, width, depth: 0.04 }), 0.003, HOLE.north),
]

const nails = ({ x, z, width, depth }: Area, height: number) =>
  [x + 0.07, x + width - 0.07].flatMap((east) =>
    [0.28, 0.72].map((share) =>
      flat(
        rectangle(
          inset({ x: east, z: z + share * depth, width: 0, depth: 0 }, -0.013),
        ),
        ...([height, NAIL] as const),
      ),
    ),
  )

/** Covered where it lies, so that it is the very board that was drawn there. */
const old = (shape: BufferGeometry) => cover(shape, "wornBoards", 0.1)

/** How high the end of a loose board is, and the middle of a bent one. */
const LIFTED = 0.07

const SHAPES: Readonly<
  Record<
    LooseBoard["kind"],
    (area: Area, color: number) => readonly BufferGeometry[]
  >
> = {
  loose: (area, color) => {
    const { x, z, width, depth } = area
    const board = block(
      { x, z: z + 0.008, width, depth: depth - 0.016 },
      ...([0, 0.022, color, 0] as const),
    )
    return [
      ...hole(area),
      old(board)
        .translate(-x, 0, -z - depth / 2)
        .rotateZ(Math.asin((LIFTED - 0.022) / width))
        .rotateY(0.05)
        .translate(x, 0.004, z + depth / 2),
    ]
  },
  missing: (area, color) => {
    const { x, z, width, depth } = area
    // What is left of it at its end, where it broke
    const stump = 0.2 * width
    const splinters: Corner[] = [
      [x, z],
      [x + stump, z],
      [x + stump * 0.72, z + 0.22 * depth],
      [x + stump * 1.25, z + 0.4 * depth],
      [x + stump * 0.8, z + 0.6 * depth],
      [x + stump * 1.05, z + 0.8 * depth],
      [x + stump * 0.7, z + depth],
      [x, z + depth],
    ]
    return [...hole(area), old(flat(splinters, 0.004, color))]
  },
  bent: (area, color) => {
    const { x, z, width, depth } = area
    const up = (share: number) => 0.004 + LIFTED * Math.sin(Math.PI * share)
    const steps = 12
    return [
      old(
        surface(
          ...([steps, 1] as const),
          (u, v) => [x + u * width, up(u), z + depth * (1 - v)],
          color,
        ),
      ),
      // Its edge, over the dark under it
      surface(
        ...([steps, 1] as const),
        (u, v) => [
          x + u * width,
          Math.max(0.002, up(u) - 0.02 * (1 - v)),
          z + depth,
        ],
        HOLE.north,
      ),
      surface(
        ...([steps, 1] as const),
        (u, v) => [
          x + u * width,
          0.002 + v * Math.max(0, up(u) - 0.022),
          z + depth - 0.002,
        ],
        DARK,
      ),
    ]
  },
  mended: (area) => {
    const over = inset(area, -0.012)
    return [
      cover(block(over, ...([0, 0.012, NEW, 0] as const)), "wood", 0.1),
      ...nails(over, 0.0128),
    ]
  },
}

/** Them as they are drawn, on a floor whose boards have this colour. */
export const looseBoardShapes = (
  boards: readonly LooseBoard[],
  color: number,
): BufferGeometry[] =>
  boards.flatMap(({ area, kind }) => [...SHAPES[kind](area, color)])
