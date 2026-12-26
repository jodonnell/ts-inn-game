import { dayOf, timeAfter } from "./clock"
import type { Config, TimeRange } from "./config"
import { withLinenUsed } from "./linen"
import { litterIn } from "./litter"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import type { GameState, Mud } from "./state"
import { strewSome } from "./strewing"
import { isOverlapping, middleOf, type Rect, type World } from "./world"

/*
 * A closed room whose repair is paid (see repairs.ts) is open again as the next day
 * begins, before it is drawn who comes on that day, or at once if that has begun. It is
 * filthy then, so somebody has to make it up before it can be given: its bed and its
 * towels are used, and there are things and mud on its floor. All of it is drawn.
 */

type Rooms = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "random"
  | "closedRooms"
  | "reopensOn"
  | "fixtures"
  | "laundry"
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "numbers"
  | "mud"
>

/** Where a patch of mud can lie in a room: where its things can, with nothing there now. */
const spotsForMud = (
  world: World,
  state: Rooms,
  room: string,
  config: Config,
): readonly Rect[] => {
  const { litter, walls, furniture, fixtures } = world.rooms[room]
  const { width, height } = config.mudPatch
  const there = [
    ...[...walls, ...furniture, ...fixtures, ...state.mud],
    ...litterIn(world, state, room, config),
  ]
  return litter
    .flatMap(({ landsAt = [], ...thing }) =>
      landsAt.map((at) => middleOf({ ...thing, ...at })),
    )
    .map(({ x, y }) => ({
      ...{ x: Math.round(x - width / 2), y: Math.round(y - height / 2) },
      ...{ width, height },
    }))
    .filter((spot) => !there.some((thing) => isOverlapping(spot, thing)))
}

/** The same with mud on the floor of a room, one patch after another, each on nothing. */
const withMud = <T extends Rooms>(
  world: World,
  state: T,
  room: string,
  patches: TimeRange,
  config: Config,
): T => {
  const count = numberIn(patches, state.random)
  // By a step and whose it is, as a save has short words for that
  const ids = Array.from(
    { length: count.value },
    (_, i) => `mud-${state.step + i}-${room}`,
  )
  return ids.reduce<T>(
    (now, id) => {
      const spots = spotsForMud(world, now, room, config)
      if (spots.length === 0) return now
      const { value, random } = randomBelow(now.random, spots.length)
      const patch: Mud = { ...spots[value], id, work: 0 }
      return { ...now, random, mud: [...now.mud, patch] }
    },
    { ...state, random: count.random },
  )
}

/** The same with so much filth: used linen, and so many things and patches of mud. */
export const withFilth = <T extends Rooms>(
  world: World,
  state: T,
  room: string,
  { strewn: things, mud }: Readonly<{ strewn: TimeRange; mud: TimeRange }>,
  config: Config,
): T => {
  const used = withLinenUsed(world, state, room)
  const { value, random } = numberIn(things, state.random)
  const strewn = strewSome(world, { ...used, random }, room, value, config)
  return withMud(world, strewn, room, mud, config)
}

/** The state once those rooms are open that are to be after the step. */
export const stepReopening = <T extends Rooms>(
  world: World,
  state: T,
  config: Config,
): T => {
  const { closedRooms, reopensOn } = state
  const today = dayOf(timeAfter(state, config), config)
  const opening = closedRooms.filter((room) => reopensOn[room] <= today)
  if (opening.length === 0) return state
  return opening.reduce<T>(
    (now, room) => withFilth(world, now, room, config.repair, config),
    {
      ...state,
      closedRooms: closedRooms.filter((room) => !opening.includes(room)),
    },
  )
}
