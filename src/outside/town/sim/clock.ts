import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { laidLow } from "@/src/outside/combat/sim/yard/hurting"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import { arenasOf } from "./arenas"
import { WARES } from "./gives"
import { isInDoor } from "./leaving"
import { NIGHT } from "./numbers"
import type { TownMap } from "./place"
import type { Night } from "./state"
import type { Street } from "./stepStreet"

/*
 * The time that each has outdoors in a night, and more with a filter for the mask. It stands still in any house and in the inn's
 * door, and never comes back. Whoever has none left is down, and nobody gets them up again.
 */

const isIndoors = (map: TownMap, at: Point) =>
  isInDoor(map.home, at) || houseAt(arenasOf(map).ways, at) !== null

/** How many steps of it there are in all. */
export const mostOutdoors = ({ filter }: Pick<Night, "filter">): number =>
  filter ? WARES[filter].outdoors : NIGHT.clock.most

/** Whether it runs for them now. */
const runsFor = (map: TownMap, fighter: Fighter) =>
  isUp(fighter) && !isIndoors(map, fighter)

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
  const left = Math.max(0, mostOutdoors(night) - (night.spent[id] ?? 0))
  return { left, runs: runsFor(map, fighter) }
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
  const most = mostOutdoors(night)
  const spent = { ...night.spent }
  const fighters = { ...yard.fighters }
  for (const id of out) {
    spent[id] = Math.min(most, (spent[id] ?? 0) + 1)
    if (spent[id] < most) continue
    const low = laidLow(fighters[id], now)
    fighters[id] = { ...low, down: { ...low.down!, isForGood: true } }
  }
  return { yard: { ...yard, fighters }, night: { ...night, spent } }
}
