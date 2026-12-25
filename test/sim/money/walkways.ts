import type { Config } from "@/src/sim/config"
import { isTouching } from "@/src/sim/doors"
import { isStuckIn } from "@/src/sim/walking"
import type { Place, World } from "@/src/sim/world"

/*
 * Where a person can walk in the inn, for one who plays by rules: see player.ts. It is a
 * grid of spots a quarter of a tile apart, and the ways from each to the next. A door
 * that is shut is no wall here: whoever comes to it opens it.
 */

/** A spot, by its number. */
export type Spot = number

/** The ways from one spot to others, the nearest first. */
export type Ways = Readonly<{
  /** Every spot that was looked at, in that order. */
  reached: readonly Spot[]
  /** The first at which one wanted to be, if any. */
  end?: Spot
  /** The spots on the way to one, without the start. */
  wayTo: (spot: Spot) => readonly Spot[]
}>

export type Walkways = Readonly<{
  places: readonly Place[]
  /** The door in whose doorway somebody at each spot stands, if any. */
  doors: readonly (string | undefined)[]
  /** The spot nearest to a place. */
  spotAt: (place: Place) => Spot
  /** The ways from a spot, up to the first that `isEnd`, but not through the doors that are `isBarred`. */
  from: (
    start: Spot,
    isBarred: (door: string) => boolean,
    isEnd?: (spot: Spot) => boolean,
  ) => Ways
}>

/**
 * One who pushes against something stands a unit away from it, and not right at it: so a
 * spot at its edge is off the grid by so much, one way or another.
 */
const NUDGES = [0, 1, -1].flatMap((x) => [0, 1, -1].map((y) => ({ x, y })))
/**
 * How much further a way seems for each spot at the edge of something: nobody walks in a
 * line so exact, and would get caught at the corner. So it leads there only to end there.
 */
const AT_EDGE = 40
const STRAIGHT = 10
const ACROSS = 14
const PER_TILE = 4

const lay = (world: World, config: Config): Walkways => {
  const size = config.unitsPerTile / PER_TILE
  const inn = Object.values(world.rooms).flatMap(({ doors }) => doors)
  const allOpen = Object.fromEntries(inn.map(({ id }) => [id, true]))
  const numbers = new Map<string, Spot>()
  const keyOf = (x: number, y: number) => `${x} ${y}`
  const places: Place[] = []
  const grid: (readonly [number, number])[] = []
  const areas = [
    ...Object.values(world.rooms).flatMap(({ floors }) => floors),
    ...inn.flatMap(({ doorway }) => doorway ?? []),
  ]
  for (const area of areas)
    for (let x = Math.ceil(area.x / size); x * size <= area.x + area.width; x++)
      for (
        let y = Math.ceil(area.y / size);
        y * size <= area.y + area.height;
        y++
      ) {
        if (numbers.has(keyOf(x, y))) continue
        const at = NUDGES.map((by) => ({
          x: x * size + by.x,
          y: y * size + by.y,
        })).find((place) => !isStuckIn(world, allOpen, place, config))
        if (!at) continue
        numbers.set(keyOf(x, y), places.length)
        places.push(at)
        grid.push([x, y])
      }
  const off = config.playerSpeed / 2
  const isAtEdge = places.map(({ x, y }) =>
    [
      { x: x + off, y },
      { x: x - off, y },
      { x, y: y + off },
      { x, y: y - off },
    ].some((place) => isStuckIn(world, allOpen, place, config)),
  )
  const beside = grid.map(([x, y]) =>
    [-1, 0, 1].flatMap((right) =>
      [-1, 0, 1].flatMap((down) => {
        if (right === 0 && down === 0) return []
        const to = numbers.get(keyOf(x + right, y + down))
        const isWay =
          numbers.has(keyOf(x + right, y)) && numbers.has(keyOf(x, y + down))
        if (to === undefined || !isWay) return []
        const far = right !== 0 && down !== 0 ? ACROSS : STRAIGHT
        return [{ to, far: far + (isAtEdge[to] ? AT_EDGE : 0) }]
      }),
    ),
  )
  // Who only leans on a shut door can walk on along it.
  const doors = places.map(
    (place) =>
      inn.find(
        (door) =>
          isTouching(door, place, config) &&
          isStuckIn(world, { ...allOpen, [door.id]: false }, place, config),
      )?.id,
  )

  const spotAt = ({ x, y }: Place): Spot => {
    const near = numbers.get(keyOf(Math.round(x / size), Math.round(y / size)))
    if (near !== undefined) return near
    const far = (spot: Spot) =>
      (places[spot].x - x) ** 2 + (places[spot].y - y) ** 2
    let best = 0
    for (let spot = 1; spot < places.length; spot += 1)
      if (far(spot) < far(best)) best = spot
    return best
  }

  const from: Walkways["from"] = (start, isBarred, isEnd = () => false) => {
    const before = new Int32Array(places.length).fill(-1)
    const isDone = new Uint8Array(places.length)
    const reached: Spot[] = []
    const wayTo = (spot: Spot) => {
      const way: Spot[] = []
      for (let at = spot; at !== start; at = before[at]) way.unshift(at)
      return way
    }
    const barred = new Set(inn.flatMap(({ id }) => (isBarred(id) ? [id] : [])))
    // By how far they are. Both grow as they are read.
    const next: (readonly [Spot, Spot])[][] = [[[start, start]]]
    for (let far = 0; far < next.length; far += 1)
      for (const [spot, last] of next[far] ?? []) {
        if (isDone[spot]) continue
        isDone[spot] = 1
        before[spot] = last
        reached.push(spot)
        if (isEnd(spot)) return { reached, end: spot, wayTo }
        for (const { to, far: more } of beside[spot]) {
          const door = doors[to]
          if (isDone[to] || (door !== undefined && barred.has(door))) continue
          ;(next[far + more] ??= []).push([to, spot])
        }
      }
    return { reached, wayTo }
  }
  return { places, doors, spotAt, from }
}

/** They are the same all through a game. */
const known = new WeakMap<World, Walkways>()
export const walkwaysOf = (world: World, config: Config): Walkways => {
  const ways = known.get(world) ?? lay(world, config)
  known.set(world, ways)
  return ways
}
