import { isPercy } from "./named"
import { minutesIntoDay } from "./clock"
import type { Config } from "./config"
import { isBothered, isLoose } from "./mice"
import { isRubbish, litterIn } from "./litter"
import { isClosed } from "./openRooms"
import type { WhenBought } from "./kitchen"
import { floorOf } from "./scurrying"
import type { GameState, Guest } from "./state"
import { hasUpgrade } from "./upgrades"
import { distance, middleOf, roomAt, type Place, type World } from "./world"

/*
 * On some later nights a mouse comes for the rubbish: to the guest who has the most of it
 * in their room, and to nobody if there is none. It nests there until the morning. What
 * their guest does about it then is in panic.ts.
 */

/** What it is called in the list of what later days bring: see laterEvents.ts. */
export const RUBBISH_MOUSE = "mouse-rubbish"

type Rubbish = Pick<
  GameState,
  | ("litter" | "bags" | "towels" | "cups" | "linen" | "trays" | "bins")
  | ("numbers" | "keepsakes")
>

/**
 * How much rubbish is in a guest room and its bathroom: each thing in its bin or on a
 * floor, and a bag for as much as a full bin.
 */
export const rubbishIn = (
  world: World,
  state: Rubbish,
  room: string,
  config: Config,
): number => {
  const { bathroom } = world.guestRooms[room]
  const lying = [room, ...(bathroom ? [bathroom] : [])]
    .flatMap((each) => litterIn(world, state, each, config))
    .map(({ kind }) =>
      kind === "bag" || kind === "bigBag"
        ? config.binHolds
        : Number(isRubbish(kind)),
    )
  return lying.reduce((sum, each) => sum + each, state.bins[room] ?? 0)
}

type Around = Rubbish &
  WhenBought &
  Pick<GameState, "guests" | "mice" | "closedRooms">

/** The guests with rubbish in their room who had no mouse yet, who has the most first. */
const withRubbish = (
  world: World,
  state: Around,
  config: Config,
): readonly Guest[] =>
  state.guests
    .filter(
      ({ room, mouseSteps, named }) =>
        room !== null &&
        // Percy has a mouse of his own: see trevor.ts.
        !isPercy({ named }) &&
        mouseSteps === undefined &&
        !isClosed(world, state, room, config),
    )
    .map((guest) => ({
      guest,
      much: rubbishIn(world, state, guest.room!, config),
    }))
    .filter(({ much }) => much > 0)
    .toSorted((one, other) => other.much - one.much)
    .map(({ guest }) => guest)

/** The room with the most rubbish that a guest has, or null if none has any. */
export const mostRubbishIn = (
  world: World,
  state: Around,
  config: Config,
): string | null => withRubbish(world, state, config)[0]?.room ?? null

/** Whether it can come to a guest now: they are in their room, with no other in there. */
const canHaveIt = (
  world: World,
  { mice }: Around,
  { room, plan, place, seat, doing }: Guest,
): boolean =>
  room !== null &&
  plan === "stay" &&
  seat === undefined &&
  roomAt(world, place) === room &&
  !isBothered(doing) &&
  !isLoose(mice[room])

/**
 * The mouse comes in at night, unseen, to where there is the most for it. A cat of the inn
 * keeps it out, as it does those that come by day.
 */
export const nestInRubbish = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (hasUpgrade(state, "cat")) return state
  const room = withRubbish(world, state, config).find((guest) =>
    canHaveIt(world, state, guest),
  )?.room
  if (!room) return state
  return { ...state, mice: { ...state.mice, [room]: "nesting" } }
}

/** Whether its guest would burst out by now if somebody passed. It comes in the night before. */
export const isUpForRubbish = (now: number, config: Config): boolean => {
  const { bursts, comes } = config.troubles.rubbishMouse
  const minute = minutesIntoDay(now, config)
  return minute >= bursts.from && minute < comes.from
}

/** Whether they do so even if nobody does. */
export const isLateForRubbish = (now: number, config: Config): boolean =>
  isUpForRubbish(now, config) &&
  minutesIntoDay(now, config) >= config.troubles.rubbishMouse.bursts.by

/** Where it is found: on the floor by the bin, or in the middle of a room without one. */
export const nestIn = (world: World, room: string, config: Config): Place => {
  const { bin } = world.rooms[room]
  const { guestDestination } = world.guestRooms[room]
  if (!bin) return guestDestination
  const by = middleOf(bin)
  return floorOf(world, config)
    .cells.filter((cell) => cell.room === room && !cell.door)
    .map(({ at }) => at)
    .reduce(
      (best, at) => (distance(at, by) < distance(best, by) ? at : best),
      guestDestination,
    )
}

/**
 * The inn as it is to be to try this out: a guest has a full bin and more on the floor, and
 * another only a bit in theirs. Both stay on, to be there the morning after.
 */
export const withRubbishAbout = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const [most, some] = state.guests.flatMap(({ room }) => room ?? [])
  if (most === undefined || some === undefined) return state
  const lying = world.rooms[most].litter
    .filter(({ kind, landsAt }) => isRubbish(kind) && landsAt?.length)
    .slice(0, 1)
    .map(({ id, landsAt }) => [id, { kind: "floor", ...landsAt![0] }] as const)
  return {
    ...state,
    guests: state.guests.map((guest) => ({
      ...guest,
      checksOut: guest.checksOut + 2,
    })),
    bins: { ...state.bins, [some]: 1, [most]: config.binHolds },
    litter: { ...state.litter, ...Object.fromEntries(lying) },
  }
}
