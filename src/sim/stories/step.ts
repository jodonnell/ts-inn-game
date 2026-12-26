import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerInAffair, stepAffair } from "./affair"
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
    (now, answer) => answerInAffair(now, answer, config),
    stepAsking(before, state, config),
  )
  return stepAffair(world, asked, config)
}
