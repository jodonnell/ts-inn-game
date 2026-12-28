import { firstCar } from "./firstTrip"
import { fueledCars } from "./siphoning"
import type { Captive, Night } from "./state"
import { PARTS } from "./gives"
import type { LootId, RescuedId, TownMap } from "./place"

/*
 * One can go out more than once a day. What somebody has done out there stays so until the next
 * morning: what is searched and taken, what fell and still lies there, the pump, and the fuel in cars.
 */

/** What a trip leaves for the next one of that day. */
export type Left = Pick<
  Night,
  "lies" | "uncovered" | "drops" | "pump" | "cars"
> &
  Readonly<{
    /** Who has been scared off, and doesn't come out before the next day. */
    hides?: RescuedId
  }>

/**
 * The cars that still have fuel after a trip. On the first of all only one car had any, which
 * stays as it is, and all others are as on any day.
 */
const carsLeft = (map: TownMap, night: Night): Night["cars"] => {
  if (!night.first || !night.cars) return night.cars
  const own = firstCar(map) ?? {}
  const others = Object.entries(fueledCars(map, night.seed)).filter(
    ([id]) => !Object.hasOwn(own, id),
  )
  return { ...Object.fromEntries(others), ...night.cars }
}

/** That of a trip that is over. */
export const leftOf = (map: TownMap, night: Night): Left => {
  const { lies, uncovered, drops, pump, captive } = night
  const cars = carsLeft(map, night)
  return {
    ...{ lies, uncovered },
    ...(cars && { cars }),
    ...(drops && { drops }),
    ...(pump && { pump }),
    ...((captive?.does === "hides" || captive?.does === "flees") && {
      hides: captive.who,
    }),
  }
}

/**
 * What lies there without the parts that the inn has by now. Where somebody has seen one it stays,
 * as all does that was uncovered.
 */
const withoutParts = (
  { lies, uncovered }: Left,
  had: readonly LootId[],
): Night["lies"] => {
  const gone = PARTS.filter((each) => had.includes(each))
  if (gone.length === 0) return lies
  return Object.fromEntries(
    Object.entries(lies).map(([spot, all]) => [
      spot,
      all.filter(
        (what, i) =>
          i < (uncovered[spot]?.shown ?? 0) ||
          !gone.some((each) => each === what),
      ),
    ]),
  )
}

/** What of it there is as another trip begins, with these brought home already. */
export const foundAgain = (
  left: Left,
  had: readonly LootId[] = [],
): Pick<Night, "lies" | "uncovered" | "drops" | "pump"> => {
  const { uncovered, drops, pump } = left
  return {
    ...{ lies: withoutParts(left, had), uncovered },
    // By other names than those who fall on this trip have.
    ...(drops && {
      drops: Object.fromEntries(
        Object.values(drops).map((each, i) => [`before-${i}`, each]),
      ),
    }),
    ...(pump && { pump }),
  }
}

/** Somebody at the start of a trip, who waits to be freed, or hides. */
export const captiveAtFirst = (
  who: RescuedId,
  { people }: TownMap,
  left: Left | undefined,
  step: number,
): Captive => ({
  ...{ ...people[who], who, way: 0, since: step, helped: 0 },
  does: left?.hides === who ? "hides" : "waits",
})
