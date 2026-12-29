import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isSafe, isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween, TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { hurtNow } from "@/src/outside/combat/sim/yard/hurting"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import type { Drop } from "@/src/outside/town/sim/drops"
import { CROSSINGS, WORLD } from "@/src/outside/town/sim/map/twisted"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { drawnTo } from "./hunters"
import { laidAlong } from "./lanes"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import type { Animal, Car, Hunt, SpotterState, TwistedYard } from "./state"

/*
 * What goes on along the ways between the places:
 * - a car that comes down a lane from one end to the other, and stops for nobody
 * - animals that stand about, and bolt from whoever comes near, also from who hunts
 * - parcels that lie there
 */

const TILE = 3200

/** Where the lanes are, across the way that they go. */
const ACROSS = [...new Set(CROSSINGS.map(({ x }) => x))]
/** It comes out of the trees at one end, and is gone among those at the other. */
const [FIRST, LAST] = [4 * TILE, (WORLD - 4) * TILE]

/** Where the car is, and which way it goes, or null if there is none. */
export const carIn = ({
  hunt: { car },
  step,
}: Pick<SpotterState, "hunt" | "step">):
  (Point & Readonly<{ way: number }>) | null => {
  if (!car) return null
  const { lane, isUpright, isBack, since } = car
  const far = (step - since) * HUNT.car.speed
  const along = isBack ? LAST - far : FIRST + far
  const across = ACROSS[lane]
  const at = isUpright ? { x: across, y: along } : { x: along, y: across }
  const on = isBack ? -TILE : TILE
  const next = isUpright ? { x: at.x, y: at.y + on } : { x: at.x + on, y: at.y }
  return { ...at, way: wayTo(at, next) }
}

/** Whether it still comes towards there, from so near, and would hit who stays. */
export const isInItsWay = (
  state: Pick<SpotterState, "hunt" | "step">,
  at: Point,
  within: number,
): boolean => {
  const car = carIn(state)
  if (!car) return false
  const { isUpright, isBack } = state.hunt.car!
  const [ahead, aside] = isUpright
    ? [at.y - car.y, at.x - car.x]
    : [at.x - car.x, at.y - car.y]
  const left = isBack ? -ahead : ahead
  return left > 0 && left < within && Math.abs(aside) < HUNT.car.near * 1.5
}

/** On the lane that is nearest to the walker, from its end that is further from them. */
const carFor = (walker: Point, now: number): Car => {
  const all = ACROSS.flatMap((across, lane) => [
    { lane, isUpright: true, off: Math.abs(walker.x - across) },
    { lane, isUpright: false, off: Math.abs(walker.y - across) },
  ])
  const [{ lane, isUpright }] = all.toSorted(
    (one, other) => one.off - other.off,
  )
  const along = isUpright ? walker.y : walker.x
  return { lane, isUpright, isBack: along < (FIRST + LAST) / 2, since: now }
}

type After = Readonly<{
  yard: TwistedYard
  hunt: Pick<Hunt, "car" | "carFrom" | "animals">
}>

const withCar = (
  { hunt }: SpotterState,
  yard: TwistedYard,
  id: string,
  now: number,
): Readonly<{ yard: TwistedYard }> & Pick<Hunt, "car" | "carFrom"> => {
  const walker = yard.fighters[id]
  const { carFrom } = hunt
  if (!hunt.car)
    return now < carFrom || !isUp(walker)
      ? { yard, car: null, carFrom }
      : { yard, car: carFor(walker, now), carFrom }
  const { speed, near, heard, rests } = HUNT.car
  const { car } = hunt
  if ((now - car.since) * speed > LAST - FIRST) {
    const { least, more } = rests
    const from = now + least + chance(yard.seed, "car", now, more)
    return { yard, car: null, carFrom: from }
  }
  const at = carIn({ hunt, step: now })!
  let next = yard
  if ((now - car.since) % HUNT.calls === 0)
    next = drawnTo(next, at, now, {
      ...{ heard, isFirst: false, senses: ["hears"] },
    })
  const left = Object.entries(next.foes).filter(
    ([, foe]) => farBetween(foe, at) >= near,
  )
  if (left.length < Object.keys(next.foes).length)
    next = { ...next, foes: Object.fromEntries(left) }
  if (
    isUp(walker) &&
    farBetween(walker, at) < near &&
    !isSafe(walker, now, RAID_YARD)
  )
    next = {
      ...next,
      fighters: { ...next.fighters, [id]: hurtNow(walker, now) },
    }
  return { yard: next, car, carFrom }
}

/** Where they stand at first. */
export const laidAnimals = (
  seed: number,
  now: number,
  walker: Point,
): readonly Animal[] =>
  laidAlong("animal", seed, now, walker, { ...HUNT.animals, clear: HUNT.sight })

export const isBolting = ({ since }: Animal) => since !== undefined

const LAST_AT = WORLD * TILE
const inside = (at: number) => Math.max(0, Math.min(LAST_AT, Math.round(at)))

const withAnimals = (
  { hunt }: SpotterState,
  yard: TwistedYard,
  walker: Point,
  car: Point | null,
  now: number,
): readonly Animal[] => {
  const { bolts, speed, shy } = HUNT.animals
  const feared = [
    { at: walker, from: shy.walker },
    ...Object.values(yard.foes).map((at) => ({ at, from: shy.hunter })),
    ...(car ? [{ at: car, from: shy.car }] : []),
  ]
  const all = hunt.animals.map((animal, i): Animal => {
    const { x, y, since, way } = animal
    if (since !== undefined && way !== undefined) {
      if (now - since > bolts) {
        const [at] = laidAlong(`animal ${i}`, yard.seed, now, walker, {
          ...{ ...HUNT.animals, many: 1, clear: HUNT.sight },
        })
        return at
      }
      const turn = (way / TURN) * 2 * Math.PI
      return {
        ...{ x: inside(x + Math.cos(turn) * speed), since, way },
        y: inside(y + Math.sin(turn) * speed),
      }
    }
    const [from] = feared
      .filter(({ at, from }) => farBetween(at, animal) < from)
      .toSorted(
        (one, other) =>
          farBetween(one.at, animal) - farBetween(other.at, animal),
      )
    return from ? { x, y, since: now, way: wayTo(from.at, animal) } : animal
  })
  // As it was, if nothing has stirred
  return all.some((each, i) => each !== hunt.animals[i]) ? all : hunt.animals
}

/** One more step of all that. */
export const withWays = (
  state: SpotterState,
  before: TwistedYard,
  now: number,
): After => {
  const id = walkerOf(state)
  const { yard, car, carFrom } = withCar(state, before, id, now)
  const at = carIn({ hunt: { ...state.hunt, car }, step: now })
  const animals = withAnimals(state, yard, yard.fighters[id], at, now)
  return { yard, hunt: { car, carFrom, animals } }
}

/** What somebody might have dropped: nothing that anybody in the diner can't do without. */
const IN_PARCELS: readonly LootId[] = [
  ...(["cartridges", "cartridges", "bandage", "tins", "wood"] as const),
  ...(["coffee", "book", "soap"] as const),
]

export const laidParcels = (
  seed: number,
  now: number,
  walker: Point,
): Readonly<Record<string, Drop>> =>
  Object.fromEntries(
    laidAlong("parcel", seed, now, walker, HUNT.parcels).map((at, i) => {
      const what = chance(seed, `in parcel ${i}`, now, IN_PARCELS.length)
      return [`parcel-${i}`, { ...at, what: IN_PARCELS[what] }]
    }),
  )
