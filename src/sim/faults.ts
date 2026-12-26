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
>

/** What lies in a room and shouldn't. What a guest has given away is nobody's fault. */
const strewnIn = (world: World, state: Around, room: string): Lying[] =>
  litterIn(world, state, room).filter(({ id }) => keepsakeOf(id) === undefined)

/** Its beds that aren't made. */
const undoneIn = ({ rooms }: World, { fixtures }: Around, room: string) =>
  rooms[room].fixtures.filter(({ id }) => !fixtures[id].done)

/** What a room can lack, as anybody who looks into it can see. */
export type Lack = Exclude<Wrong, "both">

/**
 * What is wrong with a room, as a guest sees it: an unmade bed, whatever lies on its floor,
 * no pillow on its bed, and then no clean towels on the rail of its bathroom. Its own things
 * that are neither in it nor missed there are nobody's business.
 */
const lacksIn = (
  world: World,
  state: Around,
  room: string,
): readonly Readonly<{ what: Lack; at: Rect }>[] => {
  const { fixtures } = world.rooms[room]
  const { bathroom } = world.guestRooms[room] ?? {}
  const rail = bathroom && world.rooms[bathroom]?.rail
  const lying = strewnIn(world, state, room)
  const missed = outOfPlaceIn(world, state, room).filter(
    ({ id }) => !lying.some((each) => each.id === id),
  )
  const isMissed = (what: Lying["kind"]) =>
    missed.some(({ kind }) => kind === what)
  return [
    ...undoneIn(world, state, room).map((at) => ({ what: "bed", at }) as const),
    ...lying.map((at) => ({ what: "floor", at }) as const),
    ...(isMissed("pillow") && fixtures.length > 0
      ? [{ what: "pillow", at: fixtures[0] } as const]
      : []),
    ...(isMissed("towels") && rail
      ? [{ what: "towels", at: rail } as const]
      : []),
  ]
}

/** Where all of that is, the first first. */
export const faultsIn = (
  world: World,
  state: Around,
  room: string,
): readonly Rect[] => lacksIn(world, state, room).map(({ at }) => at)

/**
 * The same in a word, for the guest to say. It is null for a room that is ready. What is
 * missing is only told of once the bed is made and nothing lies about.
 */
export const wrongIn = (
  world: World,
  state: Around,
  room: string,
): Wrong | null => {
  const all = lacksIn(world, state, room).map(({ what }) => what)
  if (all.includes("bed") && all.includes("floor")) return "both"
  return all[0] ?? null
}

/** What lies on the floor of a guest room's bathroom. */
const litterInBathroomOf = (world: World, state: Around, room: string) => {
  const { bathroom } = world.guestRooms[room]
  return bathroom ? strewnIn(world, state, bathroom) : []
}

/**
 * Whether a guest room is fully cleaned: nothing is wrong with it, all its things are back
 * where they belong, nothing lies in its bathroom, and its bin is empty, if it has one. A guest who looks at a room
 * asks for less: see `wrongIn`. Mud and water don't count.
 */
export const isFullyClean = (
  world: World,
  state: Around & Pick<GameState, "bins">,
  room: string,
): boolean =>
  wrongIn(world, state, room) === null &&
  outOfPlaceIn(world, state, room).length === 0 &&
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

/** All that a room can lack, in the order it is told. */
const LACKS = ["bed", "floor", "pillow", "towels"] as const satisfies Lack[]

/**
 * What the report says that a guest room lacks, each once. What a guest who stays there may
 * have left as they went out isn't told of.
 */
export const lacksLeftIn = (
  world: World,
  state: Lived,
  room: string,
  today: number,
): readonly Lack[] => {
  const isLived = mayHaveBeenOut(state, room, today)
  const isStrewn =
    strangeTo(world, room, litterInBathroomOf(world, state, room)).length > 0 ||
    (isLived && isLeftUndone(world, state, room, today))
  const lacks = isLived
    ? []
    : lacksIn(world, state, room).map(({ what }) => what)
  return LACKS.filter(
    (what) => lacks.includes(what) || (what === "floor" && isStrewn),
  )
}

/** Whether the report tells of the bin of a guest room, as that is all there is left to do. */
export const isBinLeftIn = (
  world: World,
  state: Lived & Pick<GameState, "bins">,
  room: string,
  today: number,
): boolean =>
  state.bins[room] > 0 &&
  !mayHaveBeenOut(state, room, today) &&
  lacksLeftIn(world, state, room, today).length === 0
