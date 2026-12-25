import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { goesOn } from "./laundry"
import type { Givable } from "./openRooms"
import { bringMouse } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import { roomToReserve } from "./reservation"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins whether it rains
 * on it, and whether the power fails in that, or whether a mouse comes in,
 * or a room is reserved, by random numbers of its own, so that nothing
 * else that is drawn changes with it. What the rain does is up to weather.ts, what goes
 * on without power to outage.ts, and what the mouse does to scurrying.ts,
 * and what comes of a reservation to reservation.ts.
 */

type Around = Pick<GameState, "step" | "playFrom" | "troubles" | "guests"> &
  Givable

/** What goes wrong on a day, given the random numbers for it. */
const drawFor = (
  world: World,
  state: Around,
  day: number,
  config: Config,
): Troubles => {
  const { rain, powerCut, mouse, reservation } = config.troubles
  const chance = randomBelow(state.troubles.random, 100)
  if (chance.value >= rain.percent + mouse.percent) {
    const isReserved =
      chance.value < rain.percent + mouse.percent + reservation.percent
    const none = { random: chance.random, day }
    if (!isReserved) return none
    const { room, random } = roomToReserve(
      ...([world, state, day, chance.random, config] as const),
    )
    return room === null ? none : { random, day, reservation: { room } }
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
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "troubles"> => {
  const { step, playFrom, troubles } = state
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  if (today < config.troubles.fromDay || today <= troubles.day)
    return { troubles }
  return { troubles: drawFor(world, state, today, config) }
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
