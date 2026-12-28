import { isBarOpen } from "./bar"
import { CONFIG, type Config } from "./config"
import { canEnterKitchen, type WhenBought } from "./kitchen"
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
 * and the passage to both, up to a day: see bar.ts and passage.ts.
 */

type Rooms = Pick<World, "guestRooms" | "kitchen" | "bar" | "passage">
type Closed = Pick<GameState, "closedRooms">

/** What tells which rooms can be given to somebody. */
export type Givable = Closed & WhenBought & Pick<GameState, "livedIn">

/** Whether somebody lives in this room for good, who is no guest. */
export const isLivedIn = (
  { livedIn = {} }: Pick<GameState, "livedIn">,
  room: string,
): boolean => Object.hasOwn(livedIn, room)

/**
 * Whether any room of the inn is a closed guest room, or the bathroom of one, or the
 * kitchen, the bar or the passage while that is shut.
 */
export const isClosed = (
  { guestRooms, kitchen, bar, passage }: Rooms,
  state: Closed & WhenBought,
  room: string,
  config: Config = CONFIG,
): boolean =>
  room === kitchen
    ? !canEnterKitchen(state, config)
    : (room === bar && !isBarOpen(state, config)) ||
      (room === passage && !isPassageOpen(state, config)) ||
      state.closedRooms.some(
        (closed) => closed === room || guestRooms[closed]?.bathroom === room,
      )

/** All that can be given to somebody, in the order of the world. */
export const roomsToGiveIn = (
  world: Rooms,
  state: Givable,
  config: Config = CONFIG,
): readonly string[] =>
  Object.keys(world.guestRooms).filter(
    (room) => !isLivedIn(state, room) && !isClosed(world, state, room, config),
  )
