import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import { hasFuel } from "./firstTrip"
import { NIGHT } from "./numbers"
import type { Freed, Night } from "./state"
import type { Street } from "./stepStreet"
import type { TownMap } from "./place"

/* Through the inn's door out of the street. What comes of it is not known here. */

/** Whether the baker is so near that they come in too. */
export const comesIn = (
  { home }: TownMap,
  baker: Freed | undefined,
): baker is Freed =>
  baker !== undefined &&
  (baker.does === "follows" || baker.does === "ducks") &&
  farBetween(baker, home.starts[0]) <= NIGHT.baker.home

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
 * The first trip is over for all as soon as somebody is in with the fuel, and never without it.
 * Who lies there is waited for, as they get up again by themselves, and would lose what they have.
 */
const leavingFirst = (
  { home }: TownMap,
  { yard: { fighters }, night }: Street,
): Leaving => {
  const isLying = Object.values(fighters).some(
    ({ away, down }) => !away && down,
  )
  const all = Object.keys(fighters)
  const inDoor = all.filter(
    (id) =>
      !isLying &&
      isUp(fighters[id]) &&
      isInDoor(home, fighters[id]) &&
      hasFuel(night, id),
  )
  const leaves = Object.fromEntries(
    inDoor.map((id) => [id, (night.leaves[id] ?? 0) + 1]),
  )
  const goesIn = Object.values(leaves).some((each) => each >= NIGHT.goesIn)
  return { night: { leaves }, goIn: goesIn ? all : [] }
}

/**
 * For how many steps now each has stood in the door, and who goes in: at once, and only after
 * a while if that leaves somebody behind whom nobody is with then.
 */
export const stepLeaving = (map: TownMap, { yard, night }: Street): Leaving => {
  if (night.first) return leavingFirst(map, { yard, night })
  const { fighters } = yard
  const follows =
    night.baker?.does === "follows" || night.baker?.does === "ducks"
  const isLeft =
    Object.values(fighters).some(({ away, down }) => !away && down) ||
    (follows && !comesIn(map, night.baker))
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
