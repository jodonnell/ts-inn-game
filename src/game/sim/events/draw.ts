import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { pickApart, pickAsked } from "@/src/sim/pickEvents"
import type { Troubles } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import type { WholeState } from "../state"
import { eventTalksOn } from "./acts"
import { stepHomeward } from "./guests"
import { NEW_EVENTS, TOWN_EVENTS } from "./list"
import { withEvents } from "./now"
import { EVENTS, NOTE_LASTS } from "./numbers"

/*
 * Which of its events a game with a town has on a day. The inn draws none by itself there, as
 * `TOWN_CONFIG` has it, but whatever of its own is due begins by its own rules: see troubles.ts
 * in src/sim.
 */

/** By which numbers it is drawn. */
const DRAWS = new WeakMap<Config, Config>()
export const drawsBy = (config: Config): Config => {
  let draws = DRAWS.get(config)
  if (!draws) {
    const { some, fromDay } = EVENTS
    const troubles = { ...config.troubles, some, fromDay, fromTime: 0 }
    DRAWS.set(config, (draws = { ...config, troubles }))
  }
  return draws
}

/** What a day brings, given what those before it did. */
export const drawnFor = (
  state: WholeState,
  day: number,
  config: Config,
): Troubles => {
  const { troubles, weather } = state
  if (day < EVENTS.fromDay) return { ...troubles, day, due: [] }
  const by = drawsBy(config)
  const must = NEW_EVENTS.find((each) => each.must?.(state, day))
  if (must)
    return {
      ...pickAsked(NEW_EVENTS, must.id, day, troubles, by, weather),
      day,
    }
  const events = TOWN_EVENTS.filter(({ may }) => may?.(state, day) ?? true)
  return {
    ...pickApart(events, day, troubles, EVENTS.apart, by, weather),
    day,
  }
}

/** The state with what a day brings, as soon as it has begun. */
const withDrawn = (state: WholeState, config: Config): WholeState => {
  const today = dayOf(timeOf(state, config), config)
  if (today <= state.troubles.day) return state
  return { ...state, troubles: drawnFor(state, today, config) }
}

/** The state in which whatever only a game with a town has begins, if it is due by now. */
const withBegun = (
  world: World,
  was: Pick<WholeState, "step">,
  state: WholeState,
  config: Config,
): WholeState => {
  const [before, now] = [timeOf(was, config), timeOf(state, config)]
  return state.troubles.due.reduce((each, { id, at }) => {
    if (now < at || before >= at) return each
    const event = NEW_EVENTS.find((one) => one.id === id)
    return event?.start(world, each, config) ?? each
  }, state)
}

/** What the events of a town do in a step of the inn, or in many while all sleep. */
export const stepEvents = (
  world: World,
  was: Pick<WholeState, "step">,
  state: WholeState,
  config: Config,
): WholeState => {
  const begun = withBegun(world, was, withDrawn(state, config), config)
  if (!begun.town?.events) return begun
  // Many go by at once while everybody sleeps.
  const many = begun.step - was.step
  const next = NEW_EVENTS.reduce(
    (now, { step }) => step?.(world, now, many, config) ?? now,
    stepHomeward(world, begun, many, config),
  )
  const { note } = next.town?.events ?? {}
  const isOld = note && next.step - note.since >= NOTE_LASTS
  const on = isOld ? withEvents(next, { note: undefined }) : next
  return eventTalksOn(world, on, config)
}
