import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config, NamedId } from "./config"
import { goesOn } from "./laundry"
import { bringMouse } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins whether it rains
 * on it, and whether the power fails in that, or whether a mouse or somebody with a name
 * comes in, by random numbers of its own, so that nothing else that is drawn changes with it. What the rain does is up to weather.ts, what goes
 * on without power to outage.ts, and what the mouse does to scurrying.ts.
 */

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  day: number,
  drawnBefore: number,
  { troubles: { rain, powerCut, mouse, named } }: Config,
  /** Who with a name could come. */
  comers: readonly NamedId[],
): Troubles => {
  const chance = randomBelow(drawnBefore, 100)
  const quiet = chance.value - rain.percent - mouse.percent
  if (quiet >= 0) {
    // As good as by chance too
    const who = comers[quiet % comers.length]
    const isDue = quiet < named.percent && who !== undefined
    return { random: chance.random, day, ...(isDue && { named: who }) }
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
    guests,
    trevor,
  }: Pick<GameState, "step" | "playFrom" | "troubles" | "guests" | "trevor">,
  config: Config,
): Pick<GameState, "troubles"> => {
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  if (today < config.troubles.fromDay || today <= troubles.day)
    return { troubles }
  const comers = (Object.keys(config.named) as NamedId[]).filter(
    // Once his mouse has been out he has had his scene.
    (id) =>
      !guests.some(({ named }) => named === id) &&
      !(id === "percy" && trevor !== undefined),
  )
  return { troubles: drawFor(today, troubles.random, config, comers) }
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
  const { rain, cutAt, mouseAt } = troubles
  const now = timeOf(state, config)
  const isNow = (at: number | undefined) =>
    at !== undefined &&
    now >= at &&
    timeOf({ step: step - 1, playFrom }, config) < at
  if (isNow(cutAt)) return cutPower(state)
  if (isNow(mouseAt)) return bringMouse(world, state, config)
  if (!isNow(rain?.until) || !isPowerOut(state)) return state
  return { ...state, power: { back: step }, laundry: goesOn(state, config) }
}
