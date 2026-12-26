import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerInAffair, stepAffair, unheardInAffair } from "./affair"
import { stepRegulars } from "./affairRegulars"
import { stepCalls } from "./calls"
import { answersIn, stepAsking } from "./answers"

/**
 * The state at the end of a step that began with `before`, with what goes on in the stories
 * of many days. It is the same while there are none.
 */
export const stepStories = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.stories) return state
  const asked = answersIn(before, state).reduce(
    (now, answer) => answerInAffair(world, now, answer, config),
    stepAsking(before, state, config),
  )
  const { state: called, gaveUp } = stepCalls(world, before, asked, config)
  const given = gaveUp.reduce(
    (now, line) => unheardInAffair(now, line, config),
    called,
  )
  return stepRegulars(world, stepAffair(world, before, given, config), config)
}
