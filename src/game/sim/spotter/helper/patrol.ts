import { crewIn } from "@/src/game/sim/spotter/crew"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import {
  along,
  farBetween,
  meets,
  TURN,
} from "@/src/outside/combat/sim/yard/geometry"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import type { TownMap } from "@/src/outside/town/sim/place"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"
import type { Says } from "./state"

/* What helpers make of the car, and of those who get out of it. */

const TILE = 3200
const { radius } = RAID_YARD.fighter
const { sees, tells } = HUNT.car
/** Its light gets no further than this to the side of a lane, with something over. */
const LIT =
  Math.sin((sees.half / TURN) * 2 * Math.PI) * sees.far + radius + TILE
/** Whoever is no further from a lane than this would soon be in it again. */
const BESIDE = LIT + 2 * TILE
/** They look for a place to hide in so many directions, no further than that. */
const [WAYS, MOST] = [16, 14]
/** They say for so long that somebody got out, whatever those do, and that they have gone. */
const [OUT, GONE] = [3 * STEPS_PER_SECOND, 6 * STEPS_PER_SECOND]

const [UPRIGHT, LEVEL] = [
  [...new Set(CROSSINGS.map(({ x }) => x))],
  [...new Set(CROSSINGS.map(({ y }) => y))],
]
/** How far that is from the middle of the nearest lane. */
const fromLanes = ({ x, y }: Point): number =>
  Math.min(
    ...UPRIGHT.map((lane) => Math.abs(lane - x)),
    ...LEVEL.map((lane) => Math.abs(lane - y)),
  )

/** Whether it is on its way to there, or may be once it has turned, with no further to go than that. */
export const isComing = (car: Car, at: Point, within: number): boolean => {
  if (car.stops) return false
  const { from, to } = car
  const [x, y] = [Math.sign(to.x - from.x), Math.sign(to.y - from.y)]
  const [byX, byY] = [at.x - car.x, at.y - car.y]
  const ahead = byX * x + byY * y
  if (ahead <= 0) return false
  if (Math.abs(byX * y) + Math.abs(byY * x) < BESIDE) return ahead < within
  const isRound =
    Math.min(Math.abs(at.x - to.x), Math.abs(at.y - to.y)) < BESIDE
  return isRound && farBetween(car, to) + farBetween(to, at) < within
}

/** Where to get out of its light, or null for who would do well to stay. */
export const hidingFrom = (map: TownMap["id"], own: Point): Point | null => {
  if (fromLanes(own) > LIT) return null
  const { things } = arenaOf("street", 0, map)
  for (let far = 1; far <= MOST; far += 1)
    for (let i = 0; i < WAYS; i += 1) {
      const by = along((i * TURN) / WAYS, far * TILE)
      const at = { x: own.x + by.x, y: own.y + by.y }
      const isFree = meets(at, { ...at, x: at.x + 1 }, things, radius) === null
      if (fromLanes(at) > LIT && isFree) return at
    }
  return null
}

/** Whether they have got out just now. */
export const isJustOut = ({ hunt: { car }, step }: SpotterState): boolean =>
  car?.stops?.out !== undefined && step - car.stops.out < OUT

/** What the walker is told of it, before anything else, or null. */
export const saysOfCar = (state: SpotterState, walker: Point): Says | null => {
  const { yard, hunt, step } = state
  const { car } = hunt
  if (!car) return null
  const at = { x: car.x, y: car.y }
  if (car.stops && car.stops.out === undefined) return { line: "spots", at }
  if (isComing(car, walker, tells)) return { line: "car", at }
  const [nearest] = crewIn(yard)
    .map(([, { x, y }]) => ({ x, y }))
    .toSorted(
      (one, other) => farBetween(one, walker) - farBetween(other, walker),
    )
  if (nearest) return { line: "out", at: nearest }
  return car.leaves !== undefined && step - car.leaves < GONE
    ? { line: "gone" }
    : null
}
