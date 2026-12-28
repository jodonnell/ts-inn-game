import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import type { Spot } from "@/src/outside/town/sim/place"
import { reachableIn, SQUARE } from "@/src/outside/town/sim/reachable"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"

/* How far it is to things in the town, for bots that have to be home in time. */

const { ways } = arenasOf(TOWN)
const all = reachableIn(TOWN)
const nameOf = ({ x, y }: Point) =>
  Math.floor(y / SQUARE) * 100_000 + Math.floor(x / SQUARE)
const numbers = new Map(all.map((each, i) => [nameOf(each), i]))
const isOutdoors = all.map((each) => houseAt(ways, each) === null)

/** The squares beside each, with how far they are. */
const besides = all.map(({ x, y }) =>
  [-1, 0, 1].flatMap((right) =>
    [-1, 0, 1].flatMap((down) => {
      const to = numbers.get(
        nameOf({ x: x + right * SQUARE, y: y + down * SQUARE }),
      )
      const isIt = to !== undefined && (right !== 0 || down !== 0)
      return isIt ? [{ to, far: SQUARE * Math.hypot(right, down) }] : []
    }),
  ),
)

const nearest = (from: Point): number => {
  const own = numbers.get(nameOf(from))
  if (own !== undefined) return own
  let [best, least] = [0, Infinity]
  all.forEach((each, i) => {
    const far = farBetween(each, from)
    if (far < least) [best, least] = [i, far]
  })
  return best
}

/** How far it is outdoors from a place to all others, in units. Indoors no time runs. */
export const outdoorsFrom = (from: Point): ((to: Point) => number) => {
  const far = new Float64Array(all.length).fill(Infinity)
  const first = nearest(from)
  far[first] = 0
  const next = [first]
  // Whoever gets nearer by another way is looked at again.
  for (const at of next)
    for (const { to, far: more } of besides[at]) {
      // Indoors a step still counts a little, for the shorter of two ways.
      const sum = far[at] + (isOutdoors[to] ? more : more / 50)
      if (sum >= far[to] - 1) continue
      far[to] = sum
      next.push(to)
    }
  return (to) => far[nearest(to)]
}

/** The same from the inn's door. */
export const fromDoor = outdoorsFrom(TOWN.home.starts[0])

const isStandable = (at: Point) => isClear(ways, at, at, YARD.fighter.radius)
const UNTOUCHED = { lies: {}, uncovered: {} }

const stands = new Map<string, Point>()
/** Where one stands to look into something, and into nothing else. */
export const besideSpot = (spot: Spot): Point => {
  const known = stands.get(spot.id)
  if (known) return known
  const off = YARD.fighter.radius + 200
  const { x, y } = middleOf(spot)
  const sides = [
    { x, y: spot.y + spot.height + off },
    { x: spot.x + spot.width + off, y },
    { x: spot.x - off, y },
    { x, y: spot.y - off },
  ].filter(isStandable)
  const near = all.filter((each) => farBetween(each, { x, y }) < 4 * SQUARE)
  const isIt = (at: Point) =>
    spotBeside(TOWN, UNTOUCHED, at as Fighter)?.id === spot.id
  const [best] = [...sides, ...near]
    .filter(isIt)
    .toSorted((one, other) => fromDoor(one) - fromDoor(other))
  const place = best ?? { x, y }
  stands.set(spot.id, place)
  return place
}

/** The nearest place to this one where one gets to. */
export const besidePoint = (to: Point): Point => all[nearest(to)]
