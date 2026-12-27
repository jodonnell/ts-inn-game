import { firstCar } from "./firstTrip"
import { fueledCars } from "./siphoning"
import type { Night } from "./state"
import type { TownMap } from "./place"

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
    /** They have been scared off, and don't come out before the next day. */
    isBakerHiding?: true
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
  const { lies, uncovered, drops, pump, baker } = night
  const cars = carsLeft(map, night)
  return {
    ...{ lies, uncovered },
    ...(cars && { cars }),
    ...(drops && { drops }),
    ...(pump && { pump }),
    ...((baker?.does === "hides" || baker?.does === "flees") && {
      isBakerHiding: true as const,
    }),
  }
}

/** What of it there is as another trip begins. */
export const foundAgain = ({
  lies,
  uncovered,
  drops,
  pump,
}: Left): Pick<Night, "lies" | "uncovered" | "drops" | "pump"> => ({
  ...{ lies, uncovered },
  // By other names than those who fall on this trip have.
  ...(drops && {
    drops: Object.fromEntries(
      Object.values(drops).map((each, i) => [`before-${i}`, each]),
    ),
  }),
  ...(pump && { pump }),
})

/** The baker at the start of a trip, who waits to be freed, or hides. */
export const bakerAtFirst = (
  { people }: TownMap,
  left: Left | undefined,
  step: number,
): NonNullable<Night["baker"]> => ({
  ...{ ...people.baker, way: 0, since: step, helped: 0 },
  does: left?.isBakerHiding ? "hides" : "waits",
})
