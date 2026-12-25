import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { goesOn } from "./laundry"
import { bringMouse } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import type { GameState, Troubles } from "./state"
import { sendToddler } from "./toddler"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins whether it rains
 * on it, and whether the power fails in that, or whether a mouse comes in or a toddler runs off, by random numbers of its own, so that nothing
 * else that is drawn changes with it. What the rain does is up to weather.ts, what goes
 * on without power to outage.ts, what the mouse does to scurrying.ts, and the toddler to toddler.ts.
 */

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  day: number,
  drawnBefore: number,
  { troubles: { rain, powerCut, mouse, toddler } }: Config,
): Troubles => {
  const chance = randomBelow(drawnBefore, 100)
  const from = rain.percent + mouse.percent
  if (chance.value >= from + toddler.percent)
    return { random: chance.random, day }
  if (chance.value >= from) {
    const comes = numberIn(toddler.comes, chance.random)
    const toddlerAt = day * MINUTES_PER_DAY + comes.value
    return { random: comes.random, day, toddlerAt }
  }
  if (chance.value >= rain.percent) {
    const comes = numberIn(mouse.comes, chance.random)
    const mouseAt = day * MINUTES_PER_DAY + comes.value
    return { random: comes.random, day, mouseAt }
  }
  const begins = numberIn(rain.begins, chance.random)
  const lasts = numberIn(rain.lasts, begins.random)
  const at = day * MINUTES_PER_DAY + begins.value
  const drawn = { day, rain: { from: at, until: at + lasts.value } }
  const fails = randomBelow(lasts.random, 100)
  if (fails.value >= powerCut.percent) return { ...drawn, random: fails.random }
  const after = numberIn(powerCut.after, fails.random)
  return { ...drawn, random: after.random, cutAt: at + after.value }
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

/** The state in which a toddler runs off, as soon as one can: that is done with then. */
const letLoose = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const sent = sendToddler(world, state, config)
  if (sent === state) return state
  const { toddlerAt: _, ...troubles } = state.troubles
  void _
  return { ...sent, troubles }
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
  const { rain, cutAt, mouseAt, toddlerAt } = troubles
  const now = timeOf(state, config)
  const isNow = (at: number | undefined) =>
    at !== undefined &&
    now >= at &&
    timeOf({ step: step - 1, playFrom }, config) < at
  if (isNow(cutAt)) return cutPower(state)
  if (isNow(mouseAt)) return bringMouse(world, state, config)
  if (
    toddlerAt !== undefined &&
    now >= toddlerAt &&
    now < toddlerAt + config.troubles.toddler.waits
  )
    return letLoose(world, state, config)
  if (!isNow(rain?.until) || !isPowerOut(state)) return state
  return { ...state, power: { back: step }, laundry: goesOn(state, config) }
}
