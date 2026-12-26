import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerInAffair, stepAffair, unheardInAffair } from "./affair"
import { stepRegulars } from "./affairRegulars"
import { answerInBank, stepBank, withLetters } from "./bank"
import { stepCalls } from "./calls"
import { answerInDot, stepDot } from "./dot"
import { answerInIda, stepIda } from "./ida"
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
  const state = withLetters(withFirstVisit(given, config), config)
  if (!state.stories) return state
  const asked = answersIn(before, state).reduce(
    (now, answer) =>
      answerInDot(
        answerInBank(
          answerInIda(
            answerInSally(
              answerInOstranders(
                answerInAffair(world, now, answer, config),
                answer,
              ),
              answer,
              config,
            ),
            answer,
            config,
          ),
          answer,
          config,
        ),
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
  const ida = stepIda(world, staff, config)
  const bank = stepBank(world, ida, config)
  const dot = stepDot(world, bank, config)
  return stepRegulars(world, dot, config)
}
