import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { Point, Rect } from "@/src/shared/sim/places"
import type { Ground } from "./ground"
import type { Piece, TownThing } from "./kinds"
import type { Plan } from "./plan"
import { moved } from "./part"
import { DINER_AT } from "./roadsideTown"
import { REFUGE_TOWN } from "./refuge"
import { standing, type Row } from "./things"
import { waysides } from "./wayside"
import { WILD_AREAS, WILDS } from "./wilds"

/*
 * A town that never stays as it is. It is cut out of that of the refuge in blocks, one for each
 * place, and between them there is only forest with long ways through it, which all look the same:
 * so while somebody is on one of them, all that they don't see can be elsewhere the next time.
 *
 * The forest has slots, three each way, with a way around each and four ways into it. A large block has a slot
 * for itself, and a small one the west or the east half of one, with the way into it between them. Which
 * is where is said by the id of the map alone.
 *
 * On the plan the blocks are where they always were, and the forest is east of them. So all is
 * built and lit but once, and only then moved: `placed.ts` does it for the rules, and
 * `render/twist.ts` in the picture.
 */

const TILE = 3200
type Spot = Readonly<{ x: number; y: number }>

export type Block = Readonly<{
  id:
    | "diner"
    | "station"
    | "loggers"
    | "ambulance"
    | "workshop"
    | "camp"
    | "bus"
    | "truck"
    | keyof typeof WILD_AREAS
  /** On the plan, in tiles. */
  area: Piece
  /** Where one stands to be there, outdoors. */
  enter: Spot
}>

const block = (
  id: Block["id"],
  [x, y, width, depth]: readonly [number, number, number, number],
  [atX, atY]: readonly [number, number],
): Block => ({ id, area: { x, y, width, depth }, enter: { x: atX, y: atY } })

/** One that is only there in this town. */
const wild = (
  id: keyof typeof WILD_AREAS,
  [x, y]: readonly [number, number],
): Block => {
  const area = WILD_AREAS[id]
  return { id, area, enter: { x: area.x + x, y: area.y + y } }
}

export const BLOCKS: readonly Block[] = [
  block("diner", [30.5, 8.6, 27, 29], [43, 30.2]),
  block("station", [97, 20.6, 25, 31], [109.5, 38]),
  block("loggers", [3, 26, 20, 20], [8.6, 35]),
  block("ambulance", [8, 9, 15, 12], [18.2, 15.8]),
  block("workshop", [67, 42, 8.4, 9.4], [71.5, 50.4]),
  block("camp", [65.4, 24.2, 9, 6.8], [71.6, 28.6]),
  block("bus", [76, 27.4, 8.4, 18.6], [82.6, 33]),
  block("truck", [73.4, 6.4, 11.4, 6.6], [75.6, 11]),
  wild("fair", [12, 15]),
  wild("cemetery", [11, 12]),
  wild("playground", [7, 11]),
  wild("roadblock", [6.4, 7]),
]

/** So many slots there are, three each way. */
export const SLOTS = 9
const ACROSS = 3
/** How large a slot is, how wide the forest between two, and how thick it is where it ends. */
const [SLOT, LANE, EDGE] = [31, 12, 5]
const PITCH = SLOT + LANE
export const WORLD = 2 * EDGE + ACROSS * PITCH + LANE
/** On the plan it begins so far in the east. */
const FROM = 134
/** The middles of the ways, in tiles of the world, along both axes. */
const LANES = Array.from(
  { length: ACROSS + 1 },
  (_, i) => EDGE + LANE / 2 + i * PITCH,
)
/** What a block can lie in: all of a slot, or its west or its east half. */
const PARTS = 3
export const partOf = (slot: number, half: number) => slot * PARTS + half
export const slotOf = (part: number) => Math.floor(part / PARTS)
/** What is no wider than this has room beside another one. */
const HALF = SLOT / 2
const isSmall = ({ area }: Block) => area.width < HALF
const ASIDE = [0, -SLOT / 4, SLOT / 4] as const
const middleOfPart = (part: number): Spot => {
  const slot = slotOf(part)
  return {
    x: LANES[slot % ACROSS] + PITCH / 2 + ASIDE[part % PARTS],
    y: LANES[Math.floor(slot / ACROSS)] + PITCH / 2,
  }
}
/** Where two ways cross, in units of the world. */
export const CROSSINGS: readonly Point[] = LANES.flatMap((y) =>
  LANES.map((x) => ({ x: x * TILE, y: y * TILE })),
)

export const twistedId = (slots: readonly number[]): TwistedId =>
  `twisted ${slots.map((each) => each.toString(36)).join("")}`
/** The part that each block lies in. */
export const slotsIn = (id: TwistedId): readonly number[] =>
  [...id.slice("twisted ".length)].map((each) => parseInt(each, 36))

/**
 * Each block somewhere, or null if they don't fit in that way. Those that stay where they are
 * have their part already, and `drawn` says which of so many is next.
 */
export const laidOut = (
  stays: readonly (number | null)[],
  isFree: (slot: number) => boolean,
  drawn: (most: number, block: number) => number,
): readonly number[] | null => {
  const taken = new Set(stays.filter((part) => part !== null))
  const has = (slot: number, halves: readonly number[]) =>
    halves.some((half) => taken.has(partOf(slot, half)))
  const parts = [...stays]
  const free = Array.from({ length: SLOTS }, (_, slot) => slot).filter(isFree)
  const put = (block: number, all: readonly number[]) => {
    if (all.length === 0) return false
    const part = all[drawn(all.length, block)]
    parts[block] = part
    taken.add(part)
    return true
  }
  // The large ones first, as the small ones go anywhere.
  for (const small of [false, true])
    for (const [i, block] of BLOCKS.entries()) {
      if (parts[i] !== null || isSmall(block) !== small) continue
      const all = small
        ? free
            .filter((slot) => !has(slot, [0]))
            .flatMap((slot) => [partOf(slot, 1), partOf(slot, 2)])
            .filter((part) => !taken.has(part))
        : free
            .filter((slot) => !has(slot, [0, 1, 2]))
            .map((slot) => partOf(slot, 0))
      if (!put(i, all)) return null
    }
  return parts as readonly number[]
}
/** Home is in the middle at first. */
export const FIRST_SLOTS: readonly number[] = [
  // The diner, the station, the loggers, the ambulance and the workshop
  ...[partOf(4, 0), partOf(8, 0), partOf(0, 0), partOf(3, 1), partOf(1, 1)],
  // The camp, the bus and the truck
  ...[partOf(6, 1), partOf(3, 2), partOf(5, 2)],
  // The fair, the graveyard, the playground and the roadblock
  ...[partOf(2, 0), partOf(7, 0), partOf(1, 2), partOf(6, 2)],
]

/** How far each block is moved from where it is on the plan, in whole tiles. */
export const movesIn = (id: TwistedId): readonly Spot[] =>
  slotsIn(id).map((part, i) => {
    const { x, y, width, depth } = BLOCKS[i].area
    const to = middleOfPart(part)
    return {
      x: Math.round(to.x - x - width / 2),
      y: Math.round(to.y - y - depth / 2),
    }
  })
/** The same of the forest. */
export const FOREST_MOVES: Spot = { x: -FROM, y: 0 }

/** Where the blocks are, in units of the world. */
export const worldAreas = (id: TwistedId): readonly Rect[] =>
  movesIn(id).map((by, i) => {
    const { x, y, width, depth } = BLOCKS[i].area
    return {
      ...{ x: Math.round((x + by.x) * TILE), y: Math.round((y + by.y) * TILE) },
      ...{ width: Math.round(width * TILE), height: Math.round(depth * TILE) },
    }
  })
const isWithin = (
  { x, y, width, height }: Rect,
  at: Point,
  /** So far around it, too. */
  about: number,
) =>
  at.x > x - about &&
  at.y > y - about &&
  at.x < x + width + about &&
  at.y < y + height + about

/** The number of the block that a place of the world is in, or -1 between them. */
export const blockAt = (id: TwistedId, at: Point, about = 0): number =>
  worldAreas(id).findIndex((area) => isWithin(area, at, about))

/** Where in the world a spot of a block is that is given in tiles of the plan. */
export const toWorld = (id: TwistedId, block: number, spot: Spot): Point => {
  const by = movesIn(id)[block]
  return {
    ...{ x: Math.round((spot.x + by.x) * TILE) },
    ...{ y: Math.round((spot.y + by.y) * TILE) },
  }
}

/**
 * No fir of the forest stands so near to a block, in tiles: it is gone while that is there. All stand
 * on twentieths of a tile, so that none is right on that line.
 */
export const MAKES_ROOM = 1.02

/** How wide the ways are, those around the slots and those into them, and no fir is on them. */
const [WIDE, NARROW] = [3.6, 2.2]
const BESIDE = 0.8
/** So far apart firs stand. */
const APART = 3.3
/** The same mess every time, from 0 to 1. */
const mess = (seed: number) => {
  const x = Math.sin(seed * 91.7 + 47.3) * 24634.6345
  return x - Math.floor(x)
}
const tenth = (tiles: number) => Math.round(tiles * 10) / 10

const INTO = Array.from({ length: ACROSS }, (_, i) => LANES[i] + PITCH / 2)
const isOnWay = ({ x, y }: Spot) => {
  const isNear = (all: readonly number[], at: number, wide: number) =>
    all.some((each) => Math.abs(at - each) < wide / 2 + BESIDE)
  return [x, y].some(
    (at) => isNear(LANES, at, WIDE) || isNear(INTO, at, NARROW),
  )
}
/** So near to the middle of a way around a slot one is on it, and so far from it well in the woods. */
const [ON, OFF] = [3, 4.5]
/** Whoever goes along a lane in the woods is so far from it: behind what stands beside it. */
const BEHIND = 6.2
const inTiles = ({ x, y }: Point) => [x / TILE, y / TILE] as const
const laneBy = (at: number, about: number) =>
  LANES.find((each) => Math.abs(at - each) < about)
/** Whether it is on one of the ways around the slots, where there is light. */
export const isOnLane = (at: Point) =>
  inTiles(at).some((each) => laneBy(each, ON) !== undefined)
/** Whether it is among the firs: on no way, and in no block. */
export const isWoods = (id: TwistedId, at: Point) => {
  const [x, y] = inTiles(at)
  return (
    !isOnWay({ x, y }) &&
    laneBy(x, OFF) === undefined &&
    laneBy(y, OFF) === undefined &&
    blockAt(id, at, TILE) < 0
  )
}
/** The place itself, or if it is on a lane, that beside it in the woods, on the side of who comes from there. */
export const besideLanes = (at: Point, from: Point): Point => {
  const aside = (to: number, side: number) => {
    const lane = laneBy(to / TILE, BEHIND)
    if (lane === undefined) return to
    return Math.round((lane + (side / TILE < lane ? -BEHIND : BEHIND)) * TILE)
  }
  return { x: aside(at.x, from.x), y: aside(at.y, from.y) }
}
/** Somewhere in the slot of that place, or of one that many to its side: both shares are from 0 to 1. */
export const inSlotBy = (
  at: Point,
  [column, line]: readonly [number, number],
  shares: Spot,
): Point => {
  const along = (value: number, by: number, share: number) => {
    const own = Math.floor((value / TILE - LANES[0]) / PITCH) + by
    const slot = Math.max(0, Math.min(ACROSS - 1, own))
    return Math.round((LANES[slot] + OFF + share * (PITCH - 2 * OFF)) * TILE)
  }
  return { x: along(at.x, column, shares.x), y: along(at.y, line, shares.y) }
}

const WAYSIDE = waysides(LANES, PITCH)
/** So much room there is around what stands beside the ways, before it more than behind it. */
const ROOM = 1
const isBesideWay = ({ x, y }: Spot) =>
  WAYSIDE.areas.some(
    (area) =>
      x > area.x - ROOM &&
      y > area.y - ROOM &&
      x < area.x + area.width + ROOM &&
      y < area.y + area.depth + ROOM,
  )

const firs = (): readonly Row[] => {
  const many = Math.floor((WORLD - 2 * EDGE) / APART)
  return Array.from({ length: many * many }, (_, i): readonly Row[] => {
    const [column, line] = [i % many, Math.floor(i / many)]
    const seed = column * 31 + line * 7.3
    // Every other row stands in the gaps of that before it.
    const x = EDGE + (column + (line % 2) * 0.45 + mess(seed) * 0.5) * APART
    const y = EDGE + (line + mess(seed + 5) * 0.55) * APART
    const middle = { x: x + 0.35, y: y + 0.35 }
    if (isOnWay(middle) || isBesideWay(middle)) return []
    return [["pine", tenth(FROM + x), tenth(y), 0.7, 0.7]]
  }).flat()
}
/** Where nobody gets: piece by piece, for only those in the picture to be drawn. */
const ends = (): readonly Row[] => {
  const many = 10
  const long = WORLD / many
  return Array.from({ length: many }, (_, i): readonly Row[] => [
    ["woods", tenth(FROM + i * long), 0, long, EDGE],
    ["woods", tenth(FROM + i * long), WORLD - EDGE, long, EDGE],
    ["woods", FROM, tenth(i * long), EDGE, long],
    ["woods", FROM + WORLD - EDGE, tenth(i * long), EDGE, long],
  ]).flat()
}
const LIGHTS: readonly Row[] = LANES.flatMap((y) =>
  LANES.map((x): Row => [
    "streetlight",
    FROM + x + 2.3,
    tenth(y - 2.7),
    0.4,
    0.4,
  ]),
)

const way = (is: Ground["is"], area: Piece): Ground => ({ is, ...area })
const long = WORLD - 2 * EDGE
const FLOOR: readonly Ground[] = [
  way("moss", { x: FROM, y: 0, width: WORLD, depth: WORLD }),
  ...[
    ...INTO.map((at) => ({ at, wide: NARROW, is: "earth" as const })),
    ...LANES.map((at) => ({ at, wide: WIDE, is: "gravel" as const })),
  ].flatMap(({ at, wide, is }) => [
    way(is, { x: FROM + at - wide / 2, y: EDGE, width: wide, depth: long }),
    way(is, { x: FROM + EDGE, y: at - wide / 2, width: long, depth: wide }),
  ]),
]

const TREES: ReadonlySet<string> = new Set(["pine", "woods"])
/** Whether all of it is in one of the blocks, with the boughs of a tree. */
const isInBlock = (what: Piece & Partial<Pick<TownThing, "kind">>) => {
  const about = TREES.has(what.kind ?? "") ? 0.8 : 0
  return BLOCKS.some(
    ({ area: { x, y, width, depth } }) =>
      what.x - about >= x &&
      what.y - about >= y &&
      what.x + what.width + about <= x + width &&
      what.y + what.depth + about <= y + depth,
  )
}

/** Where the jukebox was somebody has set up what a drone is flown from. */
const DESK: Row = ["droneDesk", 7.25, 22.6, 0.85, 1.9, "e"]
/** Who flies it stands there, in tiles of the plan. */
export const STATION = moved({ x: 8.7, y: 23.55 }, DINER_AT)

export const TWISTED_TOWN: Plan = {
  ...REFUGE_TOWN,
  id: twistedId(FIRST_SLOTS),
  size: { width: FROM + WORLD, depth: WORLD },
  twists: { blocks: BLOCKS.map(({ area }) => area), from: FROM },
  ground: [...REFUGE_TOWN.ground, ...WILDS.ground, ...FLOOR],
  places: [...REFUGE_TOWN.places, ...WILDS.places],
  houses: REFUGE_TOWN.houses.filter(isInBlock),
  ...{ solids: [], water: [], posts: [], bars: [] },
  things: [
    ...REFUGE_TOWN.things.filter(
      (each) => isInBlock(each) && each.kind !== "jukebox",
    ),
    ...standing([DESK]).map((each) => moved(each, DINER_AT)),
    ...WILDS.things,
    ...standing([...firs(), ...ends(), ...LIGHTS]),
    ...standing(
      WAYSIDE.rows.map(([kind, x, y, ...rest]) => [
        ...([kind, tenth(FROM + x), tenth(y), ...rest] as const),
      ]),
    ),
  ],
  // There is no inn: it would be far outside.
  lakeside: { x: 0, y: 1000 },
}
