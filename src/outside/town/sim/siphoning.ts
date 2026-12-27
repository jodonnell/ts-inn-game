import type { Noise } from "@/src/outside/combat/sim/raid/noises"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { NIGHT } from "./numbers"
import { gapFor } from "./packing"
import type { Car, TownMap } from "./place"
import { farTo, hasRoomFor } from "./searching"
import type { Night } from "./state"

/*
 * Fuel out of the cars that stand about. A few have some on a day. Everybody has a siphon, and
 * who holds E beside the filler of one gets it out: a small can, slowly, and much more quietly
 * than out of a pump.
 */

/** The cars that have some on the day of this seed, with nothing out of them yet. */
export const fueledCars = (
  { cars = [] }: TownMap,
  seed: number,
): NonNullable<Night["cars"]> =>
  Object.fromEntries(
    cars
      .map(({ id }) => ({ id, drawn: chance(seed, `${id} fuel`, 0, 10_000) }))
      .toSorted((one, other) => one.drawn - other.drawn)
      .slice(0, NIGHT.siphon.cars)
      .map(({ id }) => [id, 0]),
  )

/**
 * The car with fuel whose filler somebody stands beside, if there is one. One stands close to
 * the pumps: whichever is nearer counts.
 */
export const carBeside = (
  { cars = [], pumps = [] }: TownMap,
  night: Pick<Night, "cars">,
  fighter: Fighter | undefined,
): Car | null =>
  (fighter &&
    isUp(fighter) &&
    cars.find(
      ({ id, cap }) =>
        night.cars?.[id] !== undefined &&
        farBetween(cap, fighter) < NIGHT.siphon.reach &&
        !pumps.some(
          (pump) =>
            farTo(fighter, pump) <
            Math.min(NIGHT.pump.reach, farBetween(cap, fighter)),
        ),
    )) ||
  null

export type SiphonDoes = "siphon" | "smallCanIsTooBig"

/** What there is to do at a car for who stands beside its filler. */
export const doesAtCar = (
  map: TownMap,
  night: Pick<Night, "cars" | "packs" | "places">,
  id: string,
  fighter: Fighter | undefined,
): SiphonDoes | null => {
  if (!carBeside(map, night, fighter)) return null
  return hasRoomFor(night, id, "littleFuel") ? "siphon" : "smallCanIsTooBig"
}

/** The cars that any of these get fuel out of now, who hold E with room for it and free hands. */
const siphoned = (
  map: TownMap,
  night: Night,
  fighters: Readonly<Record<string, Fighter>>,
  holds: readonly string[],
): readonly Car[] => {
  const all = holds.flatMap((id) =>
    night.searches[id] || !hasRoomFor(night, id, "littleFuel")
      ? []
      : (carBeside(map, night, fighters[id]) ?? []),
  )
  return [...new Set(all)].filter(({ id }) => !isDrained(night, id))
}

const isDrained = ({ cars }: Night, id: string) =>
  cars![id] >= NIGHT.siphon.takes

/** What is heard of that in this step. */
export const siphonNoise = (
  ...about: Parameters<typeof siphoned>
): readonly Noise[] =>
  siphoned(...about).map(({ cap: { x, y } }) => ({
    ...{ x, y, far: NIGHT.siphon.noise },
  }))

/** The night once each who holds E beside a filler has done so for a step. */
export const stepSiphon = (
  map: TownMap,
  before: Night,
  fighters: Readonly<Record<string, Fighter>>,
  holds: readonly string[],
): Night => {
  if (!before.cars) return before
  let night = before
  for (const { id } of siphoned(map, night, fighters, holds))
    night = { ...night, cars: { ...night.cars, [id]: night.cars![id] + 1 } }
  for (const id of holds) {
    if (night.searches[id]) continue
    const car = carBeside(map, night, fighters[id])
    if (!car || !isDrained(night, car.id)) continue
    const pack = night.packs[id]
    const gap = gapFor(pack, night.places, "littleFuel")
    if (!gap) continue
    const { [car.id]: _, ...cars } = night.cars!
    void _
    night = { ...night, cars, packs: { ...night.packs, [id]: [...pack, gap] } }
  }
  return night
}
