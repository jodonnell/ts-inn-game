import { roomsFreeOn } from "../arrivals"
import { todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { ChoiceId } from "../dialogue"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { beatOf, hasDone, underWay, withDeed } from "./deeds"
import type { DeedId } from "./memory"
import type { StoryBeat } from "./story"
import { CROWDS, overNextDay } from "./suits"
import { keepAll, withHidden, withoutHidden } from "./things"
import { comeIn, guestCalled } from "./visits"

/*
 * Neil and Carla Ostrander, who are divorced, and mean it less each time. Their first visit is
 * an event like any other, see ostranders.ts in src/sim. From then on they come back: each
 * alone, then both, by chance, they say.
 */

const HOUR = 60

/** The room that she had, or any that is free if that isn't. */
const herRoomIn = (
  world: World,
  state: GameState,
  config: Config,
): string | undefined =>
  state.stories?.herRoom ??
  roomsFreeOn(world, state, todayOf(state, config), config)[0]

const hersIsFree: StoryBeat["needs"] = ({ world, state, day, config }) => {
  const free = roomsFreeOn(world, state, day, config)
  const hers = state.stories?.herRoom
  return hers === undefined ? free.length > 0 : free.includes(hers)
}

export const OSTRANDERS_BEATS: readonly StoryBeat[] = [
  {
    // Only remembered as it comes: see `withFirstVisit`.
    ...{ id: "ostranders-0", story: "ostranders" },
    ...{ comes: { from: 10 * HOUR, to: 11 * HOUR }, begins: () => null },
    start: (_, state) => state,
  },
  {
    ...{ id: "ostranders-1", story: "ostranders", notWith: CROWDS },
    ...{ after: { beat: "ostranders-0", days: 3 }, needs: hersIsFree },
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    start: (world, state, config) => {
      const room = herRoomIn(world, state, config)
      const come = comeIn(world, state, "neilBack", config)
      return room === undefined ? come : withHidden(come, "umbrella", room)
    },
    tryOut: { past: { "ostranders-1": [["ostranders-0"]] } },
  },
  {
    ...{ id: "ostranders-2", story: "ostranders", notWith: CROWDS },
    ...{ after: { beat: "ostranders-1", days: 2 }, needs: hersIsFree },
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    start: (world, state, config) =>
      comeIn(world, state, "carlaBack", config, { toTell: "carlaAsks" }),
    tryOut: {
      past: {
        "ostranders-2-umbrella": [
          ["ostranders-0"],
          ["ostranders-1", "umbrellaKept"],
        ],
        "ostranders-2": [["ostranders-0"], ["ostranders-1"]],
      },
    },
  },
]

/** What she was told of him. */
const HE_WAS: Partial<Record<ChoiceId, DeedId>> = {
  heAskedForRoom: "heAsked",
  heLookedWell: "lookedWell",
}

/** The state after an answer that has to do with them. */
export const answerInOstranders = (
  state: GameState,
  { line, choice }: Answer,
): GameState => {
  const did = line === "carlaAsks" ? HE_WAS[choice] : undefined
  return did ? withDeed(state, "ostranders-2", did) : state
}

const FIRST: readonly NamedId[] = ["neil", "carla"]

/** The state that remembers their first visit as it is, and which room she got. */
export const withFirstVisit = (state: GameState, config: Config): GameState => {
  const isOne = ({ named }: Guest) =>
    named !== undefined && FIRST.includes(named)
  if (!state.guests.some(isOne)) return state
  const { stories = { beats: [] } } = state
  const hers = guestCalled(state, "carla")?.room ?? stories.herRoom
  const isKnown = beatOf(state, "ostranders-0") !== undefined
  if (isKnown && stories.herRoom === hers) return state
  const day = todayOf(state, config)
  const visit = { beat: "ostranders-0", day, did: [], over: true } as const
  return {
    ...state,
    stories: {
      ...{ ...stories, ...(hers && { herRoom: hers }) },
      beats: isKnown ? stories.beats : [...stories.beats, visit],
    },
  }
}

/** Carla, who sees his umbrella at the desk once she has her key. */
const stepUmbrella = (state: GameState): GameState => {
  const her = guestCalled(state, "carlaBack")
  if (
    !her?.room ||
    !underWay(state, "ostranders-2") ||
    !hasDone(state, "ostranders-1", "umbrellaKept") ||
    hasDone(state, "ostranders-2", "umbrellaTaken") ||
    isTalkedTo(state.players, her.id)
  )
    return state
  const says = { line: "carlaTakesUmbrella", since: state.step } as const
  const guests = state.guests.map((guest) =>
    guest === her ? { ...guest, says } : guest,
  )
  return withDeed({ ...state, guests }, "ostranders-2", "umbrellaTaken")
}

/** What of all that goes on in a step. */
export const stepOstrandersStory = (
  state: GameState,
  config: Config,
): GameState => {
  const seen = stepUmbrella(state)
  // What is still about of the umbrella is at the desk by then, unless nobody has looked.
  const one = overNextDay(seen, "ostranders-1", config, (now) =>
    withoutHidden(keepAll(now, ["umbrella"])),
  )
  return overNextDay(one, "ostranders-2", config)
}
