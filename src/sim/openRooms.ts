import { isBarOpen } from "./bar"
import { isCellarOpen } from "./cellar"
import { todayOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { isKitchenOpen, type WhenBought } from "./kitchen"
import { isPassageOpen } from "./passage"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * Which guest rooms are open. A closed one is boarded up, with its bathroom: nobody is
 * offered it, stays there or cleans it, and its door doesn't open. Rules about rooms that
 * anybody could have or get into ask here. Those about all that the inn has, such as its
 * linen or its keys, go by the world alone.
 *
 * The kitchen is closed the same way, until it is bought: see kitchen.ts. So is the bar,
 * the passage to both, and the cellar, up to a day: see bar.ts, passage.ts and cellar.ts.
 *
 * On the day on which the storm gets into a room it is given to nobody new, and nobody
 * begins to clean it, though it may stay open for a while: see stormDamage.ts.
 */

type Rooms = Pick<
  World,
  "guestRooms" | "kitchen" | "bar" | "passage" | "cellar"
>
type Closed = Pick<GameState, "closedRooms">

/** What tells which rooms can be given to somebody. */
export type Givable = Closed & WhenBought & Pick<GameState, "stormHit">

/**
 * Whether any room of the inn is a closed guest room, or the bathroom of one, or the
 * kitchen, the bar, the passage or the cellar while that is shut.
 */
export const isClosed = (
  { guestRooms, kitchen, bar, passage, cellar }: Rooms,
  state: Closed & WhenBought,
  room: string,
  config: Config = CONFIG,
): boolean =>
  room === kitchen
    ? !isKitchenOpen(state, config)
    : (room === bar && !isBarOpen(state, config)) ||
      (room === passage && !isPassageOpen(state, config)) ||
      (room === cellar && !isCellarOpen(state, config)) ||
      state.closedRooms.some(
        (closed) => closed === room || guestRooms[closed]?.bathroom === room,
      )

/** Whether a room is still open, but the storm gets into it as soon as nobody is there. */
export const isClosing = (
  { guestRooms }: Pick<World, "guestRooms">,
  state: Givable,
  room: string,
  config: Config = CONFIG,
): boolean => {
  const closesOn = guestRooms[room]?.closesOn
  return (
    closesOn !== undefined &&
    !state.closedRooms.includes(room) &&
    !Object.hasOwn(state.stormHit, room) &&
    todayOf(state, config) >= closesOn
  )
}

/** Whether a room can be given to somebody, and is worth cleaning for that. */
export const canBeGiven = (
  world: Rooms,
  state: Givable,
  room: string,
  config: Config = CONFIG,
): boolean =>
  !isClosed(world, state, room) && !isClosing(world, state, room, config)

/** All of those, in the order of the world. */
export const roomsToGiveIn = (
  world: Rooms,
  state: Givable,
  config: Config = CONFIG,
): readonly string[] =>
  Object.keys(world.guestRooms).filter((room) =>
    canBeGiven(world, state, room, config),
  )
