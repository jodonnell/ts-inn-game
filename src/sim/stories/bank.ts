import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { headOut } from "../days"
import { fineFor, foundBy, isInspected, sendInspector } from "../inspector"
import { mortgageOf } from "../money"
import { freeSeats } from "../routine"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { castOf, doing, enter, isLate, walkOut, withMember } from "./cast"
import { hasDone, underWay, withDeed } from "./deeds"
import type { StoryLineId } from "./lines"
import type { CastMember, DeedId } from "./memory"
import { settleDown, upAgain } from "./seated"
import type { StoryBeat } from "./story"
import { CROWDS, hasRooms, overNextDay } from "./suits"
import { comeIn, guestCalled, renamed } from "./visits"

/*
 * The bank. Prudence Tull has written all of its letters, and comes to see who reads them. By
 * what she is told they change, see letters.ts, and one lets slip on which day her director
 * comes. He looks at the inn as the health inspector does, and asks about a file. What is
 * said to that changes the mortgage: see relief.ts.
 */

const HOUR = 60

export const BANK_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "bank-1", story: "bank", notWith: CROWDS, needs: hasRooms(1) },
    begins: ({ config }) => config.stories.bank.fromDay,
    comes: { from: 14 * HOUR, to: 17 * HOUR },
    start: (world, state, config) => comeIn(world, state, "prudence", config),
    tryOut: {},
  },
  {
    // Nobody comes: it is only for its letter, that evening.
    ...{ id: "bank-2", story: "bank" },
    after: { beat: "bank-1", days: 3 },
    comes: { from: 17 * HOUR, to: 18 * HOUR },
    start: (_, state) => state,
    tryOut: { past: { "bank-2": [["bank-1", "mild"]] } },
  },
  {
    ...{ id: "bank-3", story: "bank", isBooked: true },
    after: { beat: "bank-2", days: 2 },
    // Only one who walks about the inn from outside at a time
    notWith: [...CROWDS, "inspector", "valuer", "fake-plumber"],
    comes: { from: 13 * HOUR, to: 15 * HOUR },
    start: (world, state) => {
      const sent = sendInspector(world, enter(world, state, "crewe"))
      const { inspector } = sent
      if (!inspector) return sent
      const { says: _, ...rest } = inspector
      void _
      const says = { line: "creweComes", since: state.step } as const
      return { ...sent, inspector: { ...rest, says, isFromBank: true } }
    },
    tryOut: { past: { "bank-3": [["bank-1", "mild"], ["bank-2"]] } },
  },
  {
    ...{ id: "bank-4", story: "bank", notWith: CROWDS, needs: hasRooms(1) },
    after: { beat: "bank-3", days: 3, did: "covered" },
    comes: { from: 14 * HOUR, to: 17 * HOUR },
    start: (world, state, config) =>
      comeIn(world, state, "prudenceWrites", config),
    tryOut: {
      past: {
        "bank-4": [["bank-1", "coops"], ["bank-2"], ["bank-3", "covered"]],
      },
    },
  },
]

const STYLES: Readonly<Partial<Record<Answer["choice"], DeedId>>> = {
  ...{ itHurt: "hurt", tooMild: "mild" },
  ...{ coopsWereGood: "coops", readsLikeNovel: "coops" },
}

/** The state after an answer to her or to him, if it was one. */
export const answerInBank = (
  state: GameState,
  { line, choice }: Answer,
  config: Config,
): GameState => {
  const style = STYLES[choice]
  if (style && underWay(state, "bank-1"))
    return withDeed(state, "bank-1", style)
  const him = castOf(state, "crewe")
  if (!him || (line !== "creweAsks" && line !== "creweAsksOwed")) return state
  const leaves = doing(state, him, "leaves")
  if (choice === "coverForHer") return withDeed(leaves, "bank-3", "covered")
  if (choice === "showBooks")
    return line === "creweAsks"
      ? withDeed(leaves, "bank-3", "booksRight")
      : leaves
  if (choice !== "nameHer") return state
  const { rewards = [], step } = leaves
  const paid = { amount: config.stories.bank.pays, paidAt: step }
  return withDeed(
    { ...leaves, rewards: [...rewards, paid] },
    ...(["bank-3", "named"] as const),
  )
}

/** How late it is, in minutes from midnight of the day it is on. */
const minuteOfDay = (state: GameState, config: Config): number =>
  timeOf(state, config) - todayOf(state, config) * MINUTES_PER_DAY

/** Whether a step is the first after so many minutes from midnight of the day it is on. */
const isJust = (state: GameState, minutes: number, config: Config): boolean => {
  const { step, playFrom } = state
  const at = todayOf(state, config) * MINUTES_PER_DAY + minutes
  const before = timeOf({ step: step - 1, playFrom }, config)
  return before < at && timeOf(state, config) >= at
}

/** The state with a guest who gets up and goes down to a seat in the lobby, if one is free. */
const goesDown = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): GameState => {
  const free = freeSeats(world, state, config)
  const seat = free.find(({ kind }) => kind === "armchair") ?? free.at(0)
  const up = headOut(guest, "goSit")
  if (!seat || up === guest || isTalkedTo(state.players, guest.id)) return state
  const goes = up.plan === "goSit" ? { ...up, seat: seat.id } : up
  return {
    ...state,
    guests: state.guests.map((each) => (each === guest ? goes : each)),
  }
}

const READS = [
  "prudenceIsHurt",
  "prudenceReadsFirst",
  "prudenceReadsSecond",
  "prudenceReadsCoops",
] as const

/** What she has to tell on an evening, if anything. */
const tellsOn = (
  state: GameState,
  her: Guest,
  config: Config,
): StoryLineId | undefined => {
  if (her.named === "prudence") return READS[state.stories?.letters ?? 0]
  const isStuck =
    todayOf(state, config) === her.cameOn + config.stories.bank.stuckAfter
  return isStuck ? "prudenceIsStuck" : undefined
}

/** Her in the evening, on the way to the lobby with a draft of hers. */
const stepPrudence = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { reads, goesDownFor } = config.stories.bank
  const now = minuteOfDay(state, config)
  if (now < reads || now >= reads + goesDownFor) return state
  const her =
    guestCalled(state, "prudence") ?? guestCalled(state, "prudenceWrites")
  if (!her?.room) return state
  if (isJust(state, reads, config)) {
    const toTell = tellsOn(state, her, config)
    return toTell ? renamed(state, her.named!, { toTell }) : state
  }
  return her.toTell && her.plan === "stay"
    ? goesDown(world, state, her, config)
    : state
}

/** Him as he looks at the inn, for who sees and hears him: he is where the inspector is. */
const stepLooking = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { inspector } = state
  if (!inspector?.isFromBank) return state
  const him = castOf(state, "crewe")
  const isEvening = minuteOfDay(state, config) >= config.stories.bank.asks
  const { place, through, says } = inspector
  const comes: CastMember = {
    who: "crewe",
    place,
    does: "comes",
    since: state.step,
  }
  const { through: _, says: __, ...rest } = him ?? comes
  void [_, __]
  const now = withMember(state, {
    ...{ ...rest, place },
    ...(through && { through }),
    ...(says && { says }),
  })
  if (!isEvening && !isInspected(world, now, config)) return now
  const isFilthy = fineFor(foundBy(inspector), config) > 0
  const done = { ...now, inspector: null }
  return isFilthy ? withDeed(done, "bank-3", "filthy") : done
}

/** What he asks in the evening, by what he has seen and what is owed. */
const questionOf = (state: GameState, config: Config): StoryLineId => {
  if (hasDone(state, "bank-3", "filthy")) return "creweIsDisgusted"
  const { left } = mortgageOf(state, todayOf(state, config), config)
  return left > 0 ? "creweAsksOwed" : "creweAsks"
}

/** Him from then on, until he has left. */
const stepCrewe = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const him = castOf(state, "crewe")
  if (!him || state.inspector?.isFromBank || isTalkedTo(state.players, "crewe"))
    return state
  const { asks, leaves } = config.stories.bank
  if (him.does === "comes")
    return settleDown(world, state, him, "creweWaits", config)
  if (him.does === "leaves") return walkOut(world, state, him, config)
  const now =
    timeOf(state, config) -
    (underWay(state, "bank-3")?.day ?? 0) * MINUTES_PER_DAY
  const isAnswered = him.toTell === undefined && now >= asks
  if (
    now >= leaves ||
    isAnswered ||
    isLate(state, him, MINUTES_PER_DAY, config)
  )
    return doing(state, upAgain(world, him), "leaves")
  const question = now >= asks ? questionOf(state, config) : "creweWaits"
  return him.toTell === question
    ? state
    : withMember(state, { ...him, toTell: question })
}

/** The state with the rudest letter that the inn has had, as a day begins. */
export const withLetters = (state: GameState, config: Config): GameState => {
  const { step, playFrom, paidUp, stories } = state
  const today = todayOf(state, config)
  if (today === todayOf({ step: step - 1, playFrom }, config)) return state
  const rude = Math.min(today - 1 - paidUp, 3) as 1 | 2 | 3
  if (rude <= (stories?.letters ?? 0)) return state
  return { ...state, stories: { ...(stories ?? { beats: [] }), letters: rude } }
}

/** What of all that goes on in a step. */
export const stepBank = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.stories) return state
  const read = stepPrudence(world, state, config)
  const seen = stepCrewe(world, stepLooking(world, read, config), config)
  const one = overNextDay(seen, "bank-1", config)
  const two = overNextDay(one, "bank-2", config)
  const three = overNextDay(two, "bank-3", config)
  return overNextDay(three, "bank-4", config)
}
