import { litterIn, outOfPlaceIn } from "./litter"
import type { GameState, Wrong } from "./state"
import type { Rect, World } from "./world"

type Around = Pick<GameState, "fixtures" | "litter" | "bags">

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
