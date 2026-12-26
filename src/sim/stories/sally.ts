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
]

/** The state after an answer to one of the two, if it was one. */
export const answerInSally = (
  state: GameState,
  { line, choice }: Answer,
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
  return state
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
): GameState => stepCalling(world, stepJoan(state, config), config)
