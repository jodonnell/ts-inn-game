import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { ChoiceId } from "../dialogue"
import { isThroughWall } from "../ostranders"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import type { World } from "../world"
import { askForWedding } from "../wedding"
import { canWed } from "../weddingParty"
import type { Answer } from "./answers"
import { withCall, withoutCall } from "./calls"
import { beatOf, endBeat, hasDone, underWay, withDeed } from "./deeds"
import { isDue, withCue, withoutCue } from "./cast"
import type { DeedId } from "./memory"
import { closerBy } from "./ostrandersSoFar"
import type { StoryBeat } from "./story"
import { CROWDS, hasRooms, overNextDay } from "./suits"
import { keepAll, withHidden, withoutHidden } from "./things"
import { comeIn, guestCalled, renamed } from "./visits"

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

/** The state with the second of two on their way as well, a little after the first. */
const withOther = (state: GameState, config: Config): GameState => {
  const today = todayOf(state, config)
  const now = timeOf(state, config) - today * MINUTES_PER_DAY
  const { apart } = config.stories.ostranders
  return withCue(state, "ostranderComes", today, now + apart)
}

const FIRST_THREE = [
  ...([["ostranders-0"], ["ostranders-1"], ["ostranders-2"]] as const),
] as const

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
  {
    ...{ id: "ostranders-3", story: "ostranders", notWith: CROWDS },
    ...{ after: { beat: "ostranders-2", days: 2 }, needs: hasRooms(2) },
    comes: { from: 13 * HOUR, to: 14 * HOUR },
    start: (world, state, config) =>
      withOther(comeIn(world, state, "neilAgain", config), config),
    tryOut: {
      past: {
        "ostranders-3-softly": [
          ...([["ostranders-0"], ["ostranders-1", "umbrellaKept"]] as const),
          ["ostranders-2", "heAsked", "umbrellaTaken"],
        ],
        "ostranders-3": [["ostranders-0"], ["ostranders-1"], ["ostranders-2"]],
      },
    },
  },
  {
    ...{ id: "ostranders-4-marry", story: "ostranders" },
    after: { beat: "ostranders-3", days: 3, did: "marry" },
    // As for any other wedding: see laterEvents.ts
    notWith: [
      ...["wedding", "tour-bus", "nap-convention", "surprise-party"],
      "not-speaking",
    ],
    needs: ({ world, state }) => canWed(world) && !state.wedding,
    comes: { from: 9 * HOUR, to: 10.5 * HOUR },
    start: (world, state, config) => {
      const asked = askForWedding(world, state, config)
      return asked === state || !asked.wedding
        ? state
        : { ...asked, wedding: { ...asked.wedding, of: "ostranders" } }
    },
    tryOut: {
      past: {
        "ostranders-4-marry": [...FIRST_THREE, ["ostranders-3", "marry"]],
      },
    },
  },
  {
    ...{ id: "ostranders-4-friends", story: "ostranders", notWith: CROWDS },
    after: { beat: "ostranders-3", days: 3, did: "friends" },
    ...{ needs: hasRooms(2), comes: { from: 13 * HOUR, to: 15 * HOUR } },
    start: (world, state, config) =>
      withOther(comeIn(world, state, "neilFriend", config), config),
    tryOut: {
      past: {
        "ostranders-4-friends": [...FIRST_THREE, ["ostranders-3", "friends"]],
      },
    },
  },
  {
    ...{ id: "ostranders-4-strangers", story: "ostranders", notWith: CROWDS },
    after: { beat: "ostranders-3", days: 3, did: "strangers" },
    ...{ needs: hasRooms(2), comes: { from: 13 * HOUR, to: 15 * HOUR } },
    start: (world, state, config) => {
      const { phones } = config.stories.ostranders
      const evening = todayOf(state, config) * MINUTES_PER_DAY + phones
      const come = comeIn(world, state, "carlaNew", config)
      return withCall(withOther(come, config), "neilPhones", evening)
    },
    tryOut: {
      past: {
        "ostranders-4-strangers": [
          ...FIRST_THREE,
          ["ostranders-3", "strangers"],
        ],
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
  if (line === "neilPhones") return withoutCall(state, line)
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

/** The second of two on this day. */
const otherIn = (state: GameState): NamedId => {
  if (underWay(state, "ostranders-3")) return "carlaAgain"
  return underWay(state, "ostranders-4-strangers") ? "neilNew" : "carlaFriend"
}

/** Both on the same day: whether they talk through a wall, and how it was as they leave. */
const stepBoth = (
  world: World,
  given: GameState,
  config: Config,
): GameState => {
  const state = isDue(given, "ostranderComes", config)
    ? comeIn(world, withoutCue(given, "ostranderComes"), otherIn(given), config)
    : given
  if (!underWay(state, "ostranders-3")) return state
  const both = [
    { him: guestCalled(state, "neilAgain"), near: "neilNear" },
    { him: guestCalled(state, "carlaAgain"), near: "carlaNear" },
  ] as const
  const isTalking = both.some(
    ({ him }) => him?.says && isThroughWall(him.says.line),
  )
  const talked = isTalking
    ? withDeed(state, "ostranders-3", "neighbors")
    : state
  if (!hasDone(talked, "ostranders-3", "neighbors")) return talked
  return both.reduce(
    (now, { him, near }) =>
      him && !him.quarreled && him.checkOutAt !== undefined
        ? renamed(now, him.named!, { named: near })
        : now,
    talked,
  )
}

/** How it ends, by how much has brought them closer. */
const endOf = (state: GameState): GameState => {
  const closer = closerBy(state)
  const how = closer >= 2 ? "marry" : closer === 1 ? "friends" : "strangers"
  return withDeed(state, "ostranders-3", how)
}

/** Their wedding, which is over once the last of it has left, however it went. */
const stepTheirWedding = (state: GameState): GameState => {
  if (!underWay(state, "ostranders-4-marry")) return state
  const { wedding } = state
  if (wedding?.of !== "ostranders") return endBeat(state, "ostranders-4-marry")
  return wedding.over?.how === "wed"
    ? withDeed(state, "ostranders-4-marry", "wed")
    : state
}

/** Both of them once a week, once they are friends. */
const stepFriends = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const since = beatOf(state, "ostranders-4-friends")
  if (!since?.over) return state
  const { comes, every } = config.stories.ostranders.regulars
  const today = todayOf(state, config)
  const at = today * MINUTES_PER_DAY + comes
  const { step, playFrom } = state
  const isTime =
    timeOf({ step: step - 1, playFrom }, config) < at &&
    timeOf(state, config) >= at
  const hasRoom = () => roomsFreeOn(world, state, today, config).length >= 2
  return isTime && (today - since.day) % every === 0 && hasRoom()
    ? withOther(comeIn(world, state, "neilFriend", config), config)
    : state
}

/** What of all that goes on in a step. */
export const stepOstrandersStory = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const seen = stepBoth(world, stepUmbrella(state), config)
  // What is still about of the umbrella is at the desk by then, unless nobody has looked.
  const one = overNextDay(seen, "ostranders-1", config, (now) =>
    withoutHidden(keepAll(now, ["umbrella"])),
  )
  const two = overNextDay(one, "ostranders-2", config)
  const three = overNextDay(two, "ostranders-3", config, endOf)
  const friends = overNextDay(three, "ostranders-4-friends", config)
  const strangers = overNextDay(friends, "ostranders-4-strangers", config)
  return stepFriends(world, stepTheirWedding(strangers), config)
}
