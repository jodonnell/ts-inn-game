import { todayOf } from "../clock"
import type { Config } from "../config"
import { isHiredOn } from "../hiring"
import type { GameState } from "../state"
import { hasUpgrade } from "../upgrades"
import { bringMouse } from "../pileUp"
import type { World } from "../world"
import { withHanded, withoutThing } from "./things"
import type { Answer } from "./answers"
import { leftFrom, startLeaving, stepEnds } from "./bothEnds"
import { beatOf, hasDone, underWay, withDeed } from "./deeds"
import type { DeedId } from "./memory"
import { isJoanGone, joanIn } from "./joan"
import { answerInOffer, startOffer, stepOffer } from "./offer"
import { stepCalling, withoutTelling, withTelling } from "./staff"
import type { Inn, StoryBeat, StoryStep } from "./story"
import { overNextDay } from "./suits"

/*
 * The story of Sally and Lyle, who would never say that they like each other. It only goes on
 * while he is hired, and waits while he isn't.
 */

const HOUR = 60

const isHiredThen = ({ state, day }: Inn) => isHiredOn(state, day)

/** The first day for which he can be hired: the shop opens on the evening before. */
const hiredFirst = ({ maid }: Config) => maid.firstDay + 1

/** The inn as he has been hired for as long as he can be, to try out what comes then. */
const withLyle = (_: World, state: GameState, config: Config): GameState => ({
  ...state,
  handyman: {
    ...{ hired: [hiredFirst(config)], random: 1, day: state.maid.day },
  },
})

/** The inn as he was let go again after that. */
const withoutLyle = (_: World, state: GameState, config: Config): GameState => {
  const from = hiredFirst(config)
  const until = Math.max(from + 1, todayOf(state, config) - 1)
  return {
    ...state,
    handyman: { hired: [from, until], random: 1, day: state.maid.day },
  }
}

/** All that went before the ends. */
const UNTIL_OFFER = (last: DeedId): readonly StoryStep[] => [
  ["sally-1", "joanStays"],
  ["sally-2", "lylePaid"],
  ["sally-3", "casserolePut"],
  ["sally-4", last],
]

export const SALLY_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "sally-1", story: "sally" },
    comes: { from: 11 * HOUR, to: 12 * HOUR },
    begins: ({ state, day, config }) =>
      isHiredOn(state, day)
        ? Math.max(config.stories.fromDay, state.handyman!.hired.at(-1)! + 1)
        : null,
    only: (inn) =>
      isHiredThen(inn) && joanIn(inn.world, inn.state) !== undefined,
    start: (world, state) => {
      const joan = joanIn(world, state)
      const { stories } = state
      return joan === undefined || !stories
        ? state
        : withTelling(
            { ...state, stories: { ...stories, joan } },
            ...(["sally", "sallyAsksForJoan"] as const),
          )
    },
    tryOut: { prepare: withLyle },
  },
  {
    ...{ id: "sally-2", story: "sally", only: isHiredThen },
    after: { beat: "sally-1", days: 3 },
    comes: { from: 7 * HOUR, to: 7.5 * HOUR },
    // He isn't there, and the card is: see card.ts.
    start: (_, state) => state,
    tryOut: {
      prepare: withLyle,
      past: { "sally-2": [["sally-1", "joanStays"]] },
    },
  },
  {
    ...{ id: "sally-3", story: "sally", only: isHiredThen },
    after: { beat: "sally-2", days: 3 },
    comes: { from: 10 * HOUR, to: 11 * HOUR },
    start: (_, state) => withTelling(state, "sally", "sallyMadeTooMuch"),
    tryOut: {
      prepare: withLyle,
      past: {
        "sally-3": [
          ["sally-1", "joanStays"],
          ["sally-2", "lylePaid"],
        ],
      },
    },
  },
  {
    ...{ id: "sally-4", story: "sally" },
    only: (inn) =>
      isHiredThen(inn) && beatOf(inn.state, "sally-5-leaves") === undefined,
    after: { beat: "sally-3", days: 3 },
    comes: { from: 9.5 * HOUR, to: 10.5 * HOUR },
    start: (_, state) => startOffer(state),
    tryOut: {
      prepare: withLyle,
      past: {
        "sally-4": [
          ["sally-1", "joanStays"],
          ["sally-2", "lylePaid", "sallyTold"],
          ["sally-3", "casserolePut"],
        ],
      },
    },
  },
  {
    ...{ id: "sally-5-stays", story: "sally", only: isHiredThen },
    after: { beat: "sally-4", days: 1, not: "leaves" },
    comes: { from: 8 * HOUR, to: 9 * HOUR },
    // They have it out as they meet: see quarrels.ts.
    start: (_, state) => state,
    tryOut: {
      prepare: withLyle,
      past: { "sally-5-stays": UNTIL_OFFER("raised") },
    },
  },
  {
    ...{ id: "sally-5-leaves", story: "sally", begins: leftFrom },
    only: (inn) => !isHiredThen(inn),
    comes: { from: 10 * HOUR, to: 11 * HOUR },
    start: (_, state, config) => startLeaving(state, config),
    tryOut: {
      prepare: withoutLyle,
      past: { "sally-5-leaves": UNTIL_OFFER("leaves") },
    },
  },
]

/** The state after an answer to one of the two, if it was one. */
export const answerInSally = (
  state: GameState,
  answer: Answer,
  config: Config,
): GameState => {
  const { by, line, choice } = answer
  if (line === "sallyAsksForJoan") return withoutTelling(state, "sally")
  if (line === "lyleAsksOfWeb")
    return withDeed(
      withoutTelling(state, "lyle"),
      ...([
        "sally-1",
        choice === "leaveThatOne" ? "joanStays" : "mayGo",
      ] as const),
    )
  if (line === "cardOfLyle")
    return withDayPaid(state, choice === "payForDay", config)
  if (line === "sallyMadeTooMuch")
    return withHanded(
      ...([withoutTelling(state, "sally"), "casserole", by, config] as const),
    )
  if (line === "lyleHadFood") {
    const told = withoutTelling(state, "lyle")
    return choice === "sallyMadeIt"
      ? withDeed(told, "sally-3", "lyleKnows")
      : told
  }
  if (line === "sallyAsksOfLyle") {
    const told = withoutTelling(state, "sally")
    return choice === "grandmotherDied"
      ? withDeed(told, "sally-2", "sallyTold")
      : told
  }
  if (line === "sallyHasComb") return withoutTelling(state, "sally")
  if (line === "lyleIsBack") return withoutTelling(state, "lyle")
  return answerInOffer(state, answer, config)
}

/** The state once the card is read, and he is paid for the day, or not. She misses him. */
const withDayPaid = (
  state: GameState,
  isPaid: boolean,
  config: Config,
): GameState => {
  const { handyman } = state
  const done = withDeed(state, "sally-2", isPaid ? "lylePaid" : "lyleUnpaid")
  const asks = withTelling(done, "sally", "sallyAsksOfLyle")
  if (isPaid || !handyman) return asks
  const unpaid = [...(handyman.unpaid ?? []), todayOf(state, config)]
  return { ...asks, handyman: { ...handyman, unpaid } }
}

/** The day of the card, and the morning after it, on which he is back. */
const stepCard = (state: GameState, config: Config): GameState => {
  const beat = underWay(state, "sally-2")
  if (!beat) return state
  const isBack = state.handyman?.here && !beat.did.includes("isBack")
  const back = isBack
    ? withDeed(withTelling(state, "lyle", "lyleIsBack"), "sally-2", "isBack")
    : state
  return overNextDay(back, "sally-2", config, (over) => withoutTelling(over))
}

/** The day of the casserole, which Lyle finds, or else a mouse. */
const stepCasserole = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const beat = underWay(state, "sally-3")
  if (!beat) return state
  const isFound =
    state.handyman?.here &&
    beat.did.includes("casserolePut") &&
    !beat.did.includes("foodFound")
  const found = isFound
    ? withDeed(
        withTelling(state, "lyle", "lyleHadFood"),
        "sally-3",
        "foodFound",
      )
    : state
  return overNextDay(found, "sally-3", config, (over) => {
    const quiet = withoutTelling(over)
    const left = withoutThing(quiet, "casserole")
    return left === quiet || hasUpgrade(left, "cat")
      ? left
      : bringMouse(world, left, config, true)
  })
}

/** The day on which Lyle comes across the web. */
const stepJoan = (state: GameState, config: Config): GameState => {
  if (!underWay(state, "sally-1")) return state
  if (isJoanGone(state) && !hasDone(state, "sally-1", "joanGone"))
    return withoutTelling(withDeed(state, "sally-1", "joanGone"))
  const { tells } = state.stories!
  const isDecided = underWay(state, "sally-1")!.did.length > 0
  const asks =
    !isDecided && !tells?.lyle && state.handyman?.here !== undefined
      ? withTelling(state, "lyle", "lyleAsksOfWeb")
      : state
  return overNextDay(asks, "sally-1", config, (over) => {
    const quiet = withoutTelling(over)
    return hasDone(quiet, "sally-1", "joanGone")
      ? quiet
      : withDeed(quiet, "sally-1", "joanStays")
  })
}

/** What of all that goes on in a step. */
export const stepSally = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const quiet = stepCard(stepJoan(state, config), config)
  const fed = stepCasserole(world, quiet, config)
  const offered = stepEnds(world, stepOffer(fed, config), config)
  return stepCalling(world, offered, config)
}
