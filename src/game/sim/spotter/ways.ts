import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween, TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import type { Drop } from "@/src/outside/town/sim/drops"
import { WORLD } from "@/src/outside/town/sim/map/twisted"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { stepCar } from "./car"
import { laidAlong } from "./lanes"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import type { Animal, Hunt, SpotterState, TwistedYard } from "./state"

/*
 * What goes on along the ways between the places:
 * - a car: see car.ts
 * - animals that stand about, and bolt from whoever comes near, also from who hunts
 * - parcels that lie there
 */

type After = Readonly<{
  yard: TwistedYard
  hunt: Pick<Hunt, "car" | "carFrom" | "animals">
}>

/** Where they stand at first. */
export const laidAnimals = (
  seed: number,
  now: number,
  walker: Point,
): readonly Animal[] =>
  laidAlong("animal", seed, now, walker, { ...HUNT.animals, clear: HUNT.sight })

export const isBolting = ({ since }: Animal) => since !== undefined

const LAST_AT = WORLD * 3200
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
  const { yard, car, carFrom } = stepCar(state, before, now)
  const animals = withAnimals(state, yard, yard.fighters[id], car, now)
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
