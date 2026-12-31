import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import { NIGHT } from "./numbers"
import type { Freed, Night } from "./state"
import type { Street } from "./stepStreet"
import { followersIn } from "./stray"
import type { TownMap } from "./place"

/* Through the inn's door out of the street. What comes of it is not known here. */

/** Whether somebody who goes with one is so near that they come in too. */
export const comesIn = <T extends Freed>(
  { home }: TownMap,
  freed: T | undefined,
): freed is T =>
  freed !== undefined &&
  (freed.does === "follows" || freed.does === "ducks") &&
  farBetween(freed, home.starts[0]) <= NIGHT.freed.home

export const isInDoor = (
  { door }: TownMap["home"],
  { x, y }: Readonly<{ x: number; y: number }>,
) => {
  return (
    x >= door.x &&
    x <= door.x + door.width &&
    y >= door.y &&
    y <= door.y + door.height
  )
}

const isFarOff = (
  { door }: TownMap["home"],
  place: Readonly<{ x: number; y: number }>,
) => farBetween(place, middleOf(door)) > NIGHT.away

type Leaving = Readonly<{
  night: Pick<Night, "leaves">
  /** Who goes in now. */
  goIn: readonly string[]
}>

/**
 * For how many steps now each has stood in the door, and who goes in: at once, and only after
 * a while if that leaves somebody behind whom nobody is with then.
 */
export const stepLeaving = (map: TownMap, { yard, night }: Street): Leaving => {
  const { fighters } = yard
  const isLeft =
    Object.values(fighters).some(({ away, down }) => !away && down) ||
    followersIn(night).some((each) => !comesIn(map, each))
  const goIn: string[] = []
  const leaves: Record<string, number> = {}
  for (const [id, fighter] of Object.entries(fighters)) {
    const before = night.leaves[id]
    const stood = isUp(fighter) && isInDoor(map.home, fighter)
    if (before === undefined) {
      if (isUp(fighter) && isFarOff(map.home, fighter)) leaves[id] = 0
      continue
    }
    leaves[id] = stood ? before + 1 : 0
    const isLast = !Object.entries(fighters).some(
      ([other, each]) => other !== id && !goIn.includes(other) && isUp(each),
    )
    if (leaves[id] >= (isLast && isLeft ? NIGHT.leaves : NIGHT.goesIn))
      goIn.push(id)
  }
  return {
    night: { leaves: isSame(leaves, night.leaves) ? night.leaves : leaves },
    goIn,
  }
}

const isSame = (one: Night["leaves"], other: Night["leaves"]) =>
  Object.keys(one).length === Object.keys(other).length &&
  Object.entries(one).every(([id, each]) => other[id] === each)
