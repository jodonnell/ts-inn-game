import { newcomer } from "./arrivals"
import type { Config } from "./config"
import { QUESTIONS } from "./plumberTalk"
import { randomBelow } from "./random"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * On some later day a plumber comes to the desk whom nobody has called. He is among the
 * guests, and comes in, waits and leaves as they do, but is after no room. Players can ask
 * him about his story, and send him off.
 */

/** The state with him at the end of the street, who says who he is by chance. */
export const bringPlumber = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!world.wayOut) return state
  const { step, arrivals } = state
  // As if he came during the step that is over
  const around = { ...state, step: step - 1 }
  const { guest, random } = newcomer(world.wayOut, around, config)
  const real = randomBelow(random, 100)
  const known = randomBelow(real.random, QUESTIONS.length)
  const plumber = {
    isReal: real.value < config.troubles.plumber.realPercent,
    knows: QUESTIONS[known.value],
  }
  return {
    ...{ ...state, random: known.random },
    guests: [...state.guests, { ...guest, plumber }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
  }
}
