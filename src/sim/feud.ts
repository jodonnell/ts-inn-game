import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { randomBelow } from "@/src/shared/sim/random"
import { distanceSquared } from "./reach"
import { isSaidBy, lineSteps } from "./speech"
import type { GameState, Handyman, Maid } from "./state"
import { beginWords, haveWords, nextWords, stepWords } from "./stories/quarrels"
import { lastWayOf } from "./stories/bothEnds"
import { isSilent } from "./stories/joan"
import { roomAt, type World } from "./world"

/*
 * Sally and Lyle can't stand each other. Now and then as they come near one another they
 * have words, a line each, and stand still until they have said it. That they are never at
 * work in the same room is up to him: see handyman.ts.
 */

type Quarrel = Readonly<{
  begins: "sally" | "lyle"
  /** What each says. She calls everybody hon but him. */
  sally: LineId
  lyle: LineId
}>

export const QUARRELS = [
  { begins: "sally", sally: "seesLyle", lyle: "isAPleasure" },
  { begins: "sally", sally: "isThatWork", lyle: "isCalledFloor" },
  { begins: "sally", sally: "missedOne", lyle: "leftItForHer" },
  { begins: "lyle", lyle: "stillFirstRoom", sally: "stillFirstJob" },
  { begins: "lyle", lyle: "justFixedThat", sally: "walksAroundIt" },
] as const satisfies readonly Quarrel[]

/** All that either says to the other. */
export const QUARREL_LINES: readonly LineId[] = QUARRELS.flatMap(
  ({ sally, lyle }) => [sally, lyle],
)

type Said = NonNullable<Maid["here"]>["says"]

/** Whether somebody says one of those to the other, or is about to answer. */
export const isQuarrelling = (
  says: Said,
  step: number,
  config: Config,
): boolean =>
  says !== undefined &&
  QUARREL_LINES.includes(says.line) &&
  !isSaidBy(says, step, config)

/** How many steps after one has begun the other does. */
const answersAfter = (line: LineId, config: Config) =>
  lineSteps(line, config) + config.handyman.answerSteps

/** The longest that either ever waits to answer: for check.ts. */
export const longestAnswer = (config: Config): number =>
  Math.max(...QUARREL_LINES.map((line) => answersAfter(line, config)))

/** Whether both stand or walk in one room, near each other. */
const areNear = (
  world: World,
  { maid, handyman }: Pick<GameState, "maid" | "handyman">,
  { handyman: { meetsWithin }, unitsPerTile }: Config,
): boolean => {
  const [hers, his] = [maid.here, handyman?.here]
  return (
    hers !== undefined &&
    his !== undefined &&
    !hers.through &&
    !his.through &&
    roomAt(world, hers.place) === roomAt(world, his.place) &&
    distanceSquared(hers.place, his.place) <= (meetsWithin * unitsPerTile) ** 2
  )
}

/** The two after a step, with words between them if they have just met. */
export const stepFeud = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): Pick<GameState, "maid" | "handyman" | "stories"> => {
  if (isSilent(state, config))
    return { maid: state.maid, handyman: state.handyman }
  if (haveWords(state)) return stepWords(state, config)
  const { maid, handyman, step } = state
  // As he comes for his tools there is only one thing left to say.
  const isLast = lastWayOf(state) !== undefined
  const none = { maid, ...(handyman && { handyman }) }
  const [hers, his] = [maid.here, handyman?.here]
  if (!handyman || !hers || !his || isLast) return none
  if (!areNear(world, state, config) || areNear(world, before, config))
    return none
  const { wordsApart, wordsPercent } = config.handyman
  const isTooSoon = his.says !== undefined && step - his.says.since < wordsApart
  const isSpeaking = hers.says && !isSaidBy(hers.says, step, config)
  if (isTooSoon || isSpeaking) return none
  const chance = randomBelow(handyman.random, 100)
  const him: Handyman = { ...handyman, random: chance.random }
  if (chance.value >= wordsPercent) return { maid, handyman: him }
  const today = dayOf(timeOf(state, config), config)
  const written = nextWords(state, today)
  if (written) return beginWords({ ...state, handyman: him }, written, config)
  const { value, random } = randomBelow(chance.random, QUARRELS.length)
  const { begins, sally, lyle } = QUARRELS[value]
  const first = begins === "sally" ? sally : lyle
  const answers = step + answersAfter(first, config)
  const since = (who: Quarrel["begins"]) => (who === begins ? step : answers)
  return {
    maid: {
      ...maid,
      here: { ...hers, says: { line: sally, since: since("sally") } },
    },
    handyman: {
      ...{ ...him, random },
      here: { ...his, says: { line: lyle, since: since("lyle") } },
    },
  }
}
