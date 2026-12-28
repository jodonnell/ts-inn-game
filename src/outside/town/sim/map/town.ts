import { chance } from "@/src/outside/combat/sim/yard/chance"
import type { Arena, MapId } from "@/src/outside/combat/sim/yard/arena"
import { meets } from "@/src/outside/combat/sim/yard/geometry"
import type { Point, Rect } from "@/src/shared/sim/places"
import { findsAmong, type Find } from "./finds"
import { fillersAmong, type Filler } from "./fillers"
import {
  LOW,
  type Bar,
  type House,
  type Piece,
  type Side,
  type TownThing,
} from "./kinds"
import { isInPiece } from "./places"
import { planOf } from "./plans"
import type { Plan } from "./plan"
import type { Post } from "./posts"

/*
 * The town of a night, as the rules of a fight want it: an arena, which has only places in
 * units, and what goes with it. All nights have the same map. Only what is shut differs.
 */

const TILE = 3200
/** So much room somebody needs who looks into something, in units. */
const STANDS = 1050
/** After so many nights, the same doors are shut again. */
export const NIGHTS = 8
/**
 * How thick walls are, in tiles: thin enough for a body to stand in the middle of the tile
 * beside one. Outer ones stand inside of a house's edge, and inner ones on their line.
 */
export const WALL = { outer: 0.16, inner: 0.2 }

export type WallPiece = Piece &
  Readonly<{
    /** Which side of the house it is, or null in the middle of it. */
    side: Side | null
    /** One sees through it, and light does. */
    glass?: true
  }>

/** The pieces of a line that are left between gaps. */
const between = (
  long: number,
  gaps: readonly (readonly [at: number, wide: number])[],
) => {
  const pieces: (readonly [from: number, to: number])[] = []
  let from = 0
  for (const [at, wide] of [...gaps].sort(([one], [other]) => one - other)) {
    if (at > from) pieces.push([from, at])
    from = at + wide
  }
  if (from < long) pieces.push([from, long])
  return pieces
}

/** All the walls of a house, with its doors left out. */
export const wallsOf = (house: House): readonly WallPiece[] => {
  if (house.isRoof) return []
  const { x, y, width, depth, openings, walls = [] } = house
  const { outer, inner } = WALL
  const along = (side: Side, from: number, to: number): Piece => {
    if (side === "north")
      return { x: x + from, y, width: to - from, depth: outer }
    if (side === "south")
      return {
        x: x + from,
        y: y + depth - outer,
        width: to - from,
        depth: outer,
      }
    if (side === "west")
      return { x, y: y + from, width: outer, depth: to - from }
    return { x: x + width - outer, y: y + from, width: outer, depth: to - from }
  }
  const all = (["north", "east", "south", "west"] as const).flatMap((side) => {
    const own = openings.filter((each) => each.side === side)
    const isAcross = side === "north" || side === "south"
    const solid = between(
      isAcross ? width : depth,
      own.map(({ at, wide }) => [at, wide] as const),
    )
    return [
      ...solid.map(([from, to]) => ({ ...along(side, from, to), side })),
      ...own
        .filter(({ is }) => is === "window")
        .map(({ at, wide }) => ({
          ...along(side, at, at + wide),
          ...{ side, glass: true as const },
        })),
    ]
  })
  const inside = walls.flatMap(({ runs, long, gaps, ...corner }) =>
    between(long, gaps).map(([from, to]) => ({
      ...(runs === "east"
        ? {
            ...{ x: corner.x + from, y: corner.y - inner / 2 },
            ...{ width: to - from, depth: inner },
          }
        : {
            ...{ x: corner.x - inner / 2, y: corner.y + from },
            ...{ width: inner, depth: to - from },
          }),
      side: null,
    })),
  )
  return [...all, ...inside]
}

/** The same in units. */
export const rectOf = ({ x, y, width, depth }: Piece): Rect => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
  ...{ width: Math.round(width * TILE), height: Math.round(depth * TILE) },
})

const LOW_ONES: ReadonlySet<string> = new Set(LOW)
/** Whether shots fly over it. */
export const isLow = ({ kind }: Pick<TownThing, "kind">) => LOW_ONES.has(kind)

export type Town = Readonly<{
  plan: Plan
  night: number
  arena: Arena
  /** All that stands about, outside and in, with what is shut tonight. */
  things: readonly TownThing[]
  shut: readonly Bar[]
  /** Where who never checked out stands about, in units. */
  posts: readonly Post[]
  finds: readonly Find[]
  /** The cars, by the ids of their finds, and where their fillers are. */
  fillers: readonly Filler[]
}>

/** What is shut on a night: of each pair one, the other, or none. */
const shutOn = ({ bars }: Plan, night: number): readonly Bar[] =>
  [...new Set(bars.map(({ either }) => either))].flatMap((either) => {
    const pair = bars.filter((bar) => bar.either === either)
    return pair.slice(...at(chance(night, either, night, pair.length + 1)))
  })
const at = (which: number) => [which, which + 1] as const

/** A place in units. */
export const pointOf = ({ x, y }: Point): Point => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
})

const makeTown = (plan: Plan, night: number, shut: readonly Bar[]): Town => {
  const { size, houses, posts, starts, livedIn } = plan
  const things = [...plan.things, ...shut.map(({ thing }) => thing)]
  const walls = houses.flatMap((house) =>
    house.isShut ? [rectOf(house)] : wallsOf(house).map(rectOf),
  )
  const stops = [
    ...walls,
    ...plan.solids.map(rectOf),
    ...things.filter((thing) => !isLow(thing)).map(rectOf),
  ]
  const glass = houses.flatMap((house) =>
    house.isShut
      ? []
      : wallsOf(house)
          .filter((wall) => wall.glass)
          .map(rectOf),
  )
  const isGlass = (one: Rect) =>
    glass.some(
      (each) =>
        each.x === one.x &&
        each.y === one.y &&
        each.width === one.width &&
        each.height === one.height,
    )
  const arena: Arena = {
    sight: stops.filter((each) => !isGlass(each)),
    size: { width: size.width * TILE, height: size.depth * TILE },
    things: [
      ...stops,
      ...things.filter(isLow).map(rectOf),
      ...plan.water.map(rectOf),
    ],
    stops,
    starts: starts.map(pointOf),
    // Nobody comes in waves: see stroll.ts.
    waves: [{ foes: {}, atOnce: 0, every: 1 }],
  }
  const isFree = (at: Point, edge: Point) =>
    meets(at, { x: at.x + 1, y: at.y }, arena.things, STANDS) === null &&
    meets(at, edge, stops, 0) === null
  return {
    ...{ plan, night, arena, things, shut },
    posts: posts.map((post) => ({ ...post, ...pointOf(post) })),
    finds: findsAmong(
      plan,
      livedIn ? things.filter((each) => !isInPiece(livedIn, each)) : things,
      isFree,
    ),
    fillers: fillersAmong(things, isFree),
  }
}

const made = new Map<string, Town>()
/** A town on a night, which is made once. */
export const townOn = (night: number, map?: MapId): Town => {
  const which = ((night % NIGHTS) + NIGHTS) % NIGHTS
  const key = `${map} ${which}`
  const known = made.get(key)
  if (known) return known
  const plan = planOf(map)
  const town = makeTown(plan, which, shutOn(plan, which))
  made.set(key, town)
  return town
}

/** A town with nothing shut. */
export const openTown = (plan: Plan): Town => makeTown(plan, 0, [])
