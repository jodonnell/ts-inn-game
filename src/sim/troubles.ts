import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { goesOn } from "./laundry"
import { bringBat, isAnybodyToFlee } from "./bat"
import { bringMouse } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins whether it rains
 * on it, and whether the power fails in that, or whether a mouse or a bat comes in, by random
 * numbers of its own, so that nothing else that is drawn changes with it. What the rain does is up to weather.ts, what goes
 * on without power to outage.ts, what the mouse does to scurrying.ts, and
 * the bat to bat.ts.
 */

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  day: number,
  drawnBefore: number,
  { troubles: { rain, powerCut, mouse, bat } }: Config,
): Troubles => {
  const chance = randomBelow(drawnBefore, 100)
  const [batFrom, noneFrom] = [
    rain.percent + mouse.percent,
    rain.percent + mouse.percent + bat.percent,
  ]
  if (chance.value >= noneFrom) return { random: chance.random, day }
  if (chance.value >= batFrom) {
    const comes = numberIn(bat.comes, chance.random)
    const batAt = day * MINUTES_PER_DAY + comes.value
    return { random: comes.random, day, batAt }
  }
  if (chance.value >= rain.percent) {
    const comes = numberIn(mouse.comes, chance.random)
    const mouseAt = day * MINUTES_PER_DAY + comes.value
    return { random: comes.random, day, mouseAt }
  }
  const begins = numberIn(rain.begins, chance.random)
  const lasts = numberIn(rain.lasts, begins.random)
  const from = day * MINUTES_PER_DAY + begins.value
  const drawn = { day, rain: { from, until: from + lasts.value } }
  const fails = randomBelow(lasts.random, 100)
  if (fails.value >= powerCut.percent) return { ...drawn, random: fails.random }
  const after = numberIn(powerCut.after, fails.random)
  return { ...drawn, random: after.random, cutAt: from + after.value }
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

/** The bat that is due comes once somebody is in, or not at all if that takes too long. */
const letBatIn = (
  world: World,
  state: GameState,
  batAt: number,
  config: Config,
): GameState => {
  const isThere = isAnybodyToFlee(world, state)
  const isTooLate = timeOf(state, config) >= batAt + config.troubles.bat.waits
  if (!isThere && !isTooLate) return state
  const { batAt: _, ...troubles } = state.troubles
  void _
  const without = { ...state, troubles }
  return isThere ? bringBat(world, without, config) : without
}

/**
 * The state at the end of a step, in which what is drawn for the day may begin. If nobody
 * has seen to the power, it is back as the rain is over.
 */
export const stepTrouble = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, troubles } = state
  const { rain, cutAt, mouseAt, batAt } = troubles
  const now = timeOf(state, config)
  const isNow = (at: number | undefined) =>
    at !== undefined &&
    now >= at &&
    timeOf({ step: step - 1, playFrom }, config) < at
  if (batAt !== undefined && now >= batAt)
    return letBatIn(world, state, batAt, config)
  if (isNow(cutAt)) return cutPower(state)
  if (isNow(mouseAt)) return bringMouse(world, state, config)
  if (!isNow(rain?.until) || !isPowerOut(state)) return state
  return { ...state, power: { back: step }, laundry: goesOn(state, config) }
}
