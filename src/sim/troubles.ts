import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { bringMouse } from "./pileUp"
import { numberIn, randomBelow } from "./random"
import type { GameState, Troubles } from "./state"
import { hasUpgrade } from "./upgrades"
import { forecastFor } from "./weather"
import type { World } from "./world"

/*
 * What goes wrong on later days by chance. The first day has a story of its own, see
 * firstDay.ts, and so has the morning after it. From then on it is drawn as each day begins
 * whether a mouse comes in, by random numbers of its own, so that nothing else that is drawn
 * changes with it. None does on a day with weather of its own, see weather.ts, which is
 * trouble enough. What the mouse does is up to scurrying.ts.
 */

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  day: number,
  drawnBefore: number,
  config: Config,
): Troubles => {
  const { mouse } = config.troubles
  const { value, random } = randomBelow(drawnBefore, 100)
  if (value >= mouse.percent || forecastFor(day, config) !== null)
    return { random, day }
  const comes = numberIn(mouse.comes, random)
  return {
    ...{ random: comes.random, day },
    mouseAt: day * MINUTES_PER_DAY + comes.value,
  }
}

/** What goes wrong by the end of a step, which is drawn anew as a day begins. */
export const stepTroubles = (
  _: World,
  {
    step,
    playFrom,
    troubles,
  }: Pick<GameState, "step" | "playFrom" | "troubles">,
  config: Config,
): Pick<GameState, "troubles"> => {
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  if (today < config.troubles.fromDay || today <= troubles.day)
    return { troubles }
  return { troubles: drawFor(today, troubles.random, config) }
}

/**
 * The state at the end of a step, in which what is drawn for the day may begin. A cat of the
 * inn keeps the mouse out, see cat.ts.
 */
export const stepTrouble = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, troubles } = state
  const { mouseAt } = troubles
  const isNow =
    mouseAt !== undefined &&
    timeOf(state, config) >= mouseAt &&
    timeOf({ step: step - 1, playFrom }, config) < mouseAt
  return isNow && !hasUpgrade(state, "cat")
    ? bringMouse(world, state, config)
    : state
}
