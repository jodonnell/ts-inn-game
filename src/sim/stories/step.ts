import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerInAffair, stepAffair, unheardInAffair } from "./affair"
import { stepRegulars } from "./affairRegulars"
import { stepCalls } from "./calls"
import {
  answerInOstranders,
  stepOstrandersStory,
  withFirstVisit,
} from "./ostranders"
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
  const state = withFirstVisit(given, config)
  if (!state.stories) return state
  const asked = answersIn(before, state).reduce(
    (now, answer) =>
      answerInSally(
        answerInOstranders(answerInAffair(world, now, answer, config), answer),
        answer,
        config,
      ),
    stepAsking(before, state, config),
  )
  const { state: called, gaveUp } = stepCalls(world, before, asked, config)
  const heard = gaveUp.reduce(
    (now, line) => unheardInAffair(now, line, config),
    called,
  )
  const affair = stepAffair(world, before, heard, config)
  const divorce = stepOstrandersStory(world, affair, config)
  const staff = stepSally(world, divorce, config)
  return stepRegulars(world, staff, config)
}
