import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { goesOn } from "./laundry"
import { bringMouse } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import { missShoe } from "./shoe"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins whether it rains
 * on it, and whether the power fails in that, or whether a mouse comes in or somebody
 * misses a shoe, by random numbers of its own, so that nothing
 * else that is drawn changes with it. What the rain does is up to weather.ts, what goes
 * on without power to outage.ts, and what the mouse does to scurrying.ts.
 */

/** What begins each trouble that can be asked for by its id, whatever day it is. */
const STARTS = {
  power: (_, state) => cutPower(state),
  mouse: bringMouse,
  shoe: (world, state, config) =>
    missShoe(world, state, timeOf(state, config), config),
} as const satisfies Record<
  string,
  (world: World, state: GameState, config: Config) => GameState
>
export type TroubleId = keyof typeof STARTS
export const TROUBLE_IDS = Object.keys(STARTS) as readonly TroubleId[]

/** The state as a trouble begins in it at once, for trying it out, if there is such a one. */
export const startTrouble = (
  world: World,
  state: GameState,
  id: string,
  config: Config,
): GameState => {
  const known = TROUBLE_IDS.find((each) => each === id)
  return known ? STARTS[known](world, state, config) : state
}

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  day: number,
  drawnBefore: number,
  { troubles: { rain, powerCut, mouse, shoe } }: Config,
): Troubles => {
  const chance = randomBelow(drawnBefore, 100)
  const dry = chance.value - rain.percent
  if (dry >= mouse.percent + shoe.percent) return { random: chance.random, day }
  if (dry >= mouse.percent) {
    const comes = numberIn(shoe.comes, chance.random)
    const shoeAt = day * MINUTES_PER_DAY + comes.value
    return { random: comes.random, day, shoeAt }
  }
  if (dry >= 0) {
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
  const { rain, cutAt, mouseAt, shoeAt } = troubles
  const now = timeOf(state, config)
  const isNow = (at: number | undefined) =>
    at !== undefined &&
    now >= at &&
    timeOf({ step: step - 1, playFrom }, config) < at
  if (isNow(cutAt)) return cutPower(state)
  if (isNow(mouseAt)) return bringMouse(world, state, config)
  if (isNow(shoeAt)) return missShoe(world, state, now, config)
  if (!isNow(rain?.until) || !isPowerOut(state)) return state
  return { ...state, power: { back: step }, laundry: goesOn(state, config) }
}
