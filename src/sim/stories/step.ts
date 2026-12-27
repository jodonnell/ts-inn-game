import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerInBank, stepBank, withLetters } from "./bank"
import { stepCalls } from "./calls"
import { answerInSally, stepSally } from "./sally"
import { answersIn, stepAsking } from "./answers"

/**
 * The state at the end of a step that began with `before`, with what goes on in the stories
 * of many days. It is the same while there are none.
 */
export const stepStories = (
  world: World,
  before: GameState,
  given: GameState,
  config: Config,
): GameState => {
  const state = withLetters(given, config)
  if (!state.stories) return state
  const asked = answersIn(before, state).reduce(
    (now, answer) =>
      answerInBank(answerInSally(now, answer, config), answer, config),
    stepAsking(before, state, config),
  )
  const { state: called } = stepCalls(world, before, asked, config)
  const staff = stepSally(world, called, config)
  return stepBank(world, staff, config)
}
