import { dayOf, timeOf } from "../clock"
import type { Config } from "../config"
import { lineSteps } from "../speech"
import type { GameState } from "../state"
import { beatOf, hasDone } from "./deeds"
import type { StoryLineId } from "./lines"

/*
 * The quarrels of Sally and Lyle that are more than a line each. They are told once, in this
 * order and one a day at most, in place of one of those that they always have as they meet:
 * see feud.ts. Both stand still until it is over.
 */

type Turn = readonly ["sally" | "lyle", StoryLineId]

export const QUARREL_IDS = [
  ...(["theCorner", "theBucket", "fast", "theWeb", "atEight"] as const),
  ...(["theLadder", "lastCup", "theFloor", "theRaise"] as const),
  "theCompliment",
  // It is none: see bothEnds.ts.
  "theGoodbye",
] as const
export type QuarrelId = (typeof QUARREL_IDS)[number]

export const WRITTEN: Readonly<Record<QuarrelId, readonly Turn[]>> = {
  theCorner: [
    ["lyle", "lyleSeesSpot"],
    ["sally", "sallyLeftSpot"],
    ["lyle", "lyleAsksWhatFor"],
    ["sally", "sallyForCompany"],
  ],
  theBucket: [
    ["sally", "sallyHasBucket"],
    ["lyle", "lyleWasInWay"],
    ["sally", "sallyWasInCloset"],
  ],
  fast: [
    ["lyle", "lyleWasFast"],
    ["sally", "sallyAsksHowLong"],
    ["lyle", "lyleSaysTomorrow"],
    ["sally", "sallyAsksTomorrow"],
  ],
  theWeb: [
    ["sally", "sallyMissesJoan"],
    ["lyle", "lyleNotAnymore"],
    ["sally", "sallyNamesJoan"],
  ],
  atEight: [
    ["sally", "sallyAsksWhere"],
    ["lyle", "lyleHasTruck"],
    ["sally", "sallyWasOnBus"],
    ["lyle", "lyleInSpirit"],
  ],
  theLadder: [
    ["lyle", "lyleOnLadder"],
    ["sally", "sallyOnBreak"],
    ["lyle", "lyleOnTop"],
    ["sally", "sallyDontBeLong"],
  ],
  lastCup: [
    ["lyle", "lyleLastCoffee"],
    ["sally", "sallyKnowsThat"],
    ["lyle", "lyleIsThirsty"],
    ["sally", "sallySawHimLean"],
  ],
  theFloor: [
    ["lyle", "lyleDontWalk"],
    ["sally", "sallyWalkedThere"],
    ["lyle", "lyleWhatWasWrong"],
  ],
  theRaise: [
    ["sally", "sallyAsksPay"],
    ["lyle", "lyleGentleman"],
    ["sally", "sallySoTellMe"],
  ],
  theCompliment: [
    ["lyle", "lylePraisesBed"],
    ["sally", "sallyWhatWants"],
    ["lyle", "lyleJustWell"],
    ["sally", "sallyGetOut"],
  ],
  theGoodbye: [
    ["lyle", "lyleHasTools"],
    ["sally", "sallyMindStep"],
  ],
}

type Has = Pick<GameState, "stories">

/** Whether they are to have this one at all by now. */
const isTime = (state: Has, id: QuarrelId): boolean => {
  if (id === "theGoodbye") return false
  if (id === "theWeb") return hasDone(state, "sally-1", "joanGone")
  return id !== "theCompliment" || beatOf(state, "sally-5-stays") !== undefined
}

/** The next of them that they have as they meet on a day, if any. */
export const nextWords = (state: Has, day: number): QuarrelId | undefined => {
  const { told = [], on = -1 } = state.stories?.quarrels ?? {}
  if (on >= day) return undefined
  const left = QUARREL_IDS.filter(
    (id) => !told.includes(id) && isTime(state, id),
  )
  // What has just happened to them goes before all others.
  const next = ["theCompliment", "theWeb"] as const
  return next.find((id) => left.includes(id)) ?? left[0]
}

/** Whether they have words now, for which both stand still. */
export const haveWords = ({ stories }: Has): boolean =>
  stories?.words !== undefined

/** The state in which they begin with one of them. */
export const beginWords = (
  state: GameState,
  quarrel: QuarrelId,
  config: Config,
): GameState => {
  const stories = state.stories ?? { beats: [] }
  const told = [...(stories.quarrels?.told ?? []), quarrel]
  const on = dayOf(timeOf(state, config), config)
  const words = { quarrel, since: state.step }
  return stepWords(
    {
      ...state,
      stories: { ...stories, quarrels: { told, on }, words },
    },
    config,
  )
}

/** The state after a step of it, with what is said next, or without it once all is said. */
export const stepWords = (state: GameState, config: Config): GameState => {
  const { stories, maid, handyman, step } = state
  if (!stories?.words) return state
  const { words, ...others } = stories
  const over = { ...state, stories: others }
  if (!maid.here || !handyman?.here) return over
  let since = words.since
  for (const [who, line] of WRITTEN[words.quarrel]) {
    if (step < since) return state
    if (step === since) {
      const says = { line, since }
      return who === "sally"
        ? { ...state, maid: { ...maid, here: { ...maid.here, says } } }
        : {
            ...state,
            handyman: { ...handyman, here: { ...handyman.here, says } },
          }
    }
    since += lineSteps(line, config) + config.handyman.answerSteps
  }
  return step < since ? state : over
}
