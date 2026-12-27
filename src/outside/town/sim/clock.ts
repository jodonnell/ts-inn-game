import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { laidLow } from "@/src/outside/combat/sim/yard/hurting"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import { arenasOf } from "./arenas"
import { isInDoor } from "./leaving"
import type { TownMap } from "./place"
import type { Night } from "./state"
import type { Street } from "./stepStreet"

/*
 * The time that each has outdoors on a trip. It stands still in any house and in the inn's
 * door, and never comes back. Whoever has none left is down, and nobody gets them up again.
 */

const isIndoors = (map: TownMap, at: Point) =>
  isInDoor(map.home, at) || houseAt(arenasOf(map).ways, at) !== null

/** Whether it runs for them now. */
const runsFor = (map: TownMap, fighter: Fighter) =>
  isUp(fighter) && !isIndoors(map, fighter)

/** How many steps somebody has left outdoors. */
export const outdoorsLeft = (
  { outdoors, spent }: Pick<Night, "outdoors" | "spent">,
  id: string,
): number => Math.max(0, (outdoors[id] ?? 0) - (spent[id] ?? 0))

/**
 * How many steps somebody has left outdoors, and whether they are getting fewer. It is null on
 * the first trip, which has no hurry.
 */
export const clockOf = (
  map: TownMap,
  { yard, night }: Street,
  id: string,
): Readonly<{ left: number; runs: boolean }> | null => {
  const fighter = yard.fighters[id]
  if (!fighter || night.first) return null
  return { left: outdoorsLeft(night, id), runs: runsFor(map, fighter) }
}

/** A step of it for all. */
export const stepClock = (
  map: TownMap,
  { yard, night }: Street,
  now: number,
): Street => {
  const out = Object.keys(yard.fighters).filter((id) =>
    runsFor(map, yard.fighters[id]),
  )
  if (out.length === 0) return { yard, night }
  const spent = { ...night.spent }
  const fighters = { ...yard.fighters }
  for (const id of out) {
    if (outdoorsLeft(night, id) > 0) spent[id] = (spent[id] ?? 0) + 1
    if (outdoorsLeft({ ...night, spent }, id) > 0) continue
    const low = laidLow(fighters[id], now)
    fighters[id] = { ...low, down: { ...low.down!, isForGood: true } }
  }
  return { yard: { ...yard, fighters }, night: { ...night, spent } }
}
