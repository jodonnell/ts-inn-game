import { litterIn, outOfPlaceIn } from "./litter"
import type { GameState, Wrong } from "./state"
import { isStayingOn } from "./stays"
import type { Rect, World } from "./world"

type Around = Pick<GameState, "fixtures" | "litter" | "bags" | "towels">

const undoneIn = ({ rooms }: World, { fixtures }: Around, room: string) =>
  rooms[room].fixtures.filter(({ id }) => !fixtures[id].done)

/**
 * What is wrong with a room, as a guest sees it: an unmade bed, and then whatever
 * lies on its floor.
 */
export const faultsIn = (
  world: World,
  state: Around,
  room: string,
): readonly Rect[] => [
  ...undoneIn(world, state, room),
  ...litterIn(world, state, room),
]

/**
 * The same in a word, for the guest to say. It is null for a room that is ready.
 * Its floor is wrong while anything lies on it, and while a thing of its own is
 * anywhere but where it belongs.
 */
export const wrongIn = (
  world: World,
  state: Around,
  room: string,
): Wrong | null => {
  const isBed = undoneIn(world, state, room).length > 0
  const isFloor =
    litterIn(world, state, room).length > 0 ||
    outOfPlaceIn(world, state, room).length > 0
  if (isBed && isFloor) return "both"
  if (isBed) return "bed"
  return isFloor ? "floor" : null
}

/**
 * Whether anything is wrong with a room, but for what a guest who stays there may
 * have left as they went out: its bed and its own things (see makingUp.ts). Who
 * came today hasn't been out yet, as that is decided when they wake.
 */
export const isLeftUndone = (
  world: World,
  state: Around & Pick<GameState, "guests">,
  room: string,
  today: number,
): boolean => {
  const mayHaveBeenOut = state.guests.some(
    (guest) =>
      guest.room === room && isStayingOn(guest) && guest.cameOn < today,
  )
  if (!mayHaveBeenOut) return wrongIn(world, state, room) !== null
  const own = world.rooms[room].litter.map(({ id }) => id)
  return (
    undoneIn(world, state, room).some(({ type }) => type !== "bed") ||
    litterIn(world, state, room).some(({ id }) => !own.includes(id))
  )
}
