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

/**
 * The first trip is over as soon as somebody is in with the fuel, and never without it. Who lies
 * there is waited for, as they get up again by themselves, and would lose what they have.
 */
const leavingFirst = (
  { home }: TownMap,
  { yard, night }: Street,
): ReturnType<typeof stepLeaving> => {
  const isIn = Object.entries(yard.fighters).some(
    ([id, each]) => isUp(each) && isInDoor(home, each) && hasFuel(night, id),
  )
  const isLying = Object.values(yard.fighters).some(
    ({ away, down }) => !away && down,
  )
  const leaves = isIn && !isLying ? night.leaves + 1 : 0
  return { night: { leaves }, goesIn: leaves >= NIGHT.goesIn }
}

/**
 * For how many steps now all who are up have stood in the door, and whether they go in: at
 * once if nobody is left behind, and if somebody is, only after a while.
 */
export const stepLeaving = (
  map: TownMap,
  { yard, night }: Street,
): Readonly<{
  night: Pick<Night, "leaves" | "isAway">
  goesIn: boolean
}> => {
  const there = Object.values(yard.fighters).filter(({ away }) => !away)
  const up = there.filter(({ down }) => !down)
  if (night.first) return leavingFirst(map, { yard, night })
  const isAway =
    night.isAway ?? (up.some((each) => isFarOff(map.home, each)) || undefined)
  const away = isAway && { isAway }
  if (
    !isAway ||
    up.length === 0 ||
    !up.every((each) => isInDoor(map.home, each))
  )
    return { night: { ...away, leaves: 0 }, goesIn: false }
  const leaves = night.leaves + 1
  const follows =
    night.baker?.does === "follows" || night.baker?.does === "ducks"
  const leavesSomebody =
    up.length < there.length || (follows && !comesIn(map, night.baker))
  const long = leavesSomebody ? NIGHT.leaves : NIGHT.goesIn
  return { night: { ...away, leaves }, goesIn: leaves >= long }
}
