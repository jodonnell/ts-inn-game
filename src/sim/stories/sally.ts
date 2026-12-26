import { todayOf } from "../clock"
import type { Config } from "../config"
import { isHiredOn } from "../hiring"
import type { GameState } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { hasDone, underWay, withDeed } from "./deeds"
import { isJoanGone, joanIn } from "./joan"
import { stepCalling, withoutTelling, withTelling } from "./staff"
import type { Inn, StoryBeat } from "./story"
import { overNextDay } from "./suits"

/*
 * The story of Sally and Lyle, who would never say that they like each other. It only goes on
 * while he is hired, and waits while he isn't.
 */

const HOUR = 60

const isHiredThen = ({ state, day }: Inn) => isHiredOn(state, day)

/** The inn as he has been hired for some days, to try out what comes then. */
const withLyle = (_: World, state: GameState): GameState => ({
  ...state,
  handyman: {
    ...{ hired: [state.maid.day], random: 1, day: state.maid.day },
  },
})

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
]

/** The state after an answer to one of the two, if it was one. */
export const answerInSally = (
  state: GameState,
  { line, choice }: Answer,
  config: Config,
): GameState => {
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
  if (line === "sallyAsksOfLyle") {
    const told = withoutTelling(state, "sally")
    return choice === "grandmotherDied"
      ? withDeed(told, "sally-2", "sallyTold")
      : told
  }
  return line === "lyleIsBack" ? withoutTelling(state, "lyle") : state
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
): GameState =>
  stepCalling(world, stepCard(stepJoan(state, config), config), config)
