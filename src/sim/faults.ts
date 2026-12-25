import { isCatOn } from "./cat"
import { keepsakeOf } from "./keepsakes"
import { litterIn, outOfPlaceIn, type Lying } from "./litter"
import type { GameState, Wrong } from "./state"
import { isStayingOn } from "./stays"
import type { Rect, World } from "./world"

type Around = Pick<
  GameState,
  | "fixtures"
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "numbers"
  | "cat"
>

/** What lies in a room and shouldn't. What a guest has given away is nobody's fault. */
const strewnIn = (world: World, state: Around, room: string): Lying[] =>
  litterIn(world, state, room).filter(({ id }) => keepsakeOf(id) === undefined)

/** Its beds that aren't made, or have the cat on them. */
const undoneIn = ({ rooms }: World, state: Around, room: string) =>
  rooms[room].fixtures.filter(
    ({ id }) => !state.fixtures[id].done || isCatOn(state, id),
  )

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
  ...strewnIn(world, state, room),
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
    strewnIn(world, state, room).length > 0 ||
    outOfPlaceIn(world, state, room).length > 0
  if (isBed && isFloor) return "both"
  if (isBed) return "bed"
  return isFloor ? "floor" : null
}

/** What lies on the floor of a guest room's bathroom. */
const litterInBathroomOf = (world: World, state: Around, room: string) => {
  const { bathroom } = world.guestRooms[room]
  return bathroom ? strewnIn(world, state, bathroom) : []
}

/**
 * Whether a guest room is fully cleaned: nothing is wrong with it, nothing lies in
 * its bathroom, and its bin is empty, if it has one. A guest who looks at a room
 * asks for less: see `wrongIn`. Mud and water don't count.
 */
export const isFullyClean = (
  world: World,
  state: Around & Pick<GameState, "bins">,
  room: string,
): boolean =>
  wrongIn(world, state, room) === null &&
  litterInBathroomOf(world, state, room).length === 0 &&
  !(state.bins[room] > 0)

type Lived = Around & Pick<GameState, "guests">

/**
 * Whether a guest who stays in a room may have been out since they came. Who came
 * today hasn't been yet, as that is decided when they wake.
 */
const mayHaveBeenOut = ({ guests }: Lived, room: string, today: number) =>
  guests.some(
    (guest) =>
      guest.room === room && isStayingOn(guest) && guest.cameOn < today,
  )

/** Those of these things that don't belong to a room. */
const strangeTo = (
  { rooms }: World,
  room: string,
  things: readonly Lying[],
): readonly Lying[] =>
  things.filter(({ id }) => !rooms[room].litter.some((own) => own.id === id))

/**
 * Whether anything is wrong with a room, but for what a guest who stays there may
 * have left as they went out: its bed and its own things (see makingUp.ts).
 */
export const isLeftUndone = (
  world: World,
  state: Lived,
  room: string,
  today: number,
): boolean => {
  if (!mayHaveBeenOut(state, room, today))
    return wrongIn(world, state, room) !== null
  return (
    undoneIn(world, state, room).some(({ type }) => type !== "bed") ||
    strangeTo(world, room, strewnIn(world, state, room)).length > 0
  )
}

/**
 * What the report tells of a guest room that isn't fully clean: that it isn't made
 * up, or if that is all, that its bin isn't empty. What a guest who stays there
 * may have left as they went out isn't told of, nor is their bin.
 */
export const leftUndoneIn = (
  world: World,
  state: Lived & Pick<GameState, "bins">,
  room: string,
  today: number,
): "room" | "bin" | null => {
  const inBathroom = litterInBathroomOf(world, state, room)
  if (
    isLeftUndone(world, state, room, today) ||
    strangeTo(world, room, inBathroom).length > 0
  )
    return "room"
  const isTold = !mayHaveBeenOut(state, room, today)
  return isTold && !isFullyClean(world, state, room) ? "bin" : null
}
