import { timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { FIRE, isFireLow } from "./fire"
import { workAfter } from "./jobs"
import { canShout } from "./outage"
import { shared, replaced } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { isInStreet, type World } from "./world"

/*
 * A freezing evening on some later days, see troubles.ts. The fire in the lobby burns down
 * much faster in it. While it burns well guests come down to sit by it, and nobody rings
 * the desk: see routine.ts and phone.ts. While it is low they stay in their rooms, ring for
 * one towel after another to wear, and mind it in the end.
 */

type Freezing = Pick<GameState, "step" | "playFrom" | "troubles">

/** Whether it freezes now. */
export const isCold = (state: Freezing, config: Config): boolean => {
  const { cold } = state.troubles
  const now = timeOf(state, config)
  return cold !== undefined && now >= cold.from && now < cold.until
}

export type AtTheFire = Freezing & Pick<GameState, "fire">

/** Whether there is a good fire to sit by while it freezes. */
export const isCozy = (state: AtTheFire, config: Config): boolean =>
  isCold(state, config) && !isFireLow(state, config)

/** For how many minutes it has been freezing with a low fire, if it is. */
export const chillyFor = (
  state: AtTheFire,
  config: Config,
): number | undefined => {
  const { cold } = state.troubles
  if (!cold || !isCold(state, config) || !isFireLow(state, config))
    return undefined
  const low = state.fire.fed + config.fire.lasts
  return timeOf(state, config) - Math.max(low, cold.from)
}

/** Whether another so many minutes are over with this step, given what is counted. */
export const isTurnOf = (
  minutes: number,
  every: number,
  { stepsPerDay }: Config,
): boolean => minutes % every < (24 * 60) / stepsPerDay

/** When a fire counts as fed that is to burn for so many more minutes. */
const fedFor = (now: number, minutes: number, { fire }: Config): number =>
  Math.max(0, Math.floor(now) - fire.lasts + minutes)

/** The fire as it begins to freeze: it is soon low, however lately it was seen to. */
export const chilled = (state: GameState, config: Config): GameState => {
  const { firstLow } = config.troubles.cold
  const low = fedFor(timeOf(state, config), firstLow, config)
  const { fire } = state
  return { ...state, fire: { ...fire, fed: Math.min(fire.fed, low) } }
}

/** The fire after a step that began at `state`, by the ids of the jobs worked on. */
export const stepFire = (
  state: Freezing & Pick<GameState, "fire">,
  worked: readonly string[],
  now: number,
  config: Config,
): GameState["fire"] => {
  const { fire } = state
  if (!isFireLow(state, config)) return fire
  const work = workAfter(worked, FIRE, fire.work)
  if (work < config.fire.workSteps)
    return work === fire.work ? fire : { ...fire, work }
  const { lasts } = config.fire
  const burns = isCold(state, config) ? config.troubles.cold.fireLasts : lasts
  return { fed: fedFor(now, burns, config), work: 0 }
}

/** What guests shout about a low fire, and what who sits by a good one says, in turns. */
export const FREEZING = [
  ...(["whoLetTheFireOut", "putWoodOnTheFire"] as const),
  ...(["mustacheIsFrozen", "myTeaIsSolid"] as const),
] as const satisfies readonly LineId[]
export const COZY = [
  ...(["canFeelMyToes", "dontLetItGoOut", "notMovingTillSpring"] as const),
] as const satisfies readonly LineId[]
const ALL_SAID: readonly LineId[] = [...FREEZING, ...COZY]

type Around = AtTheFire & Pick<GameState, "players" | "guests">

/** The guests at the end of a step, with one of them saying something about the fire. */
const speakOfFire = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests, troubles } = state
  const chilly = chillyFor(state, config)
  const { shoutEvery, praiseEvery } = config.troubles.cold
  const every = chilly === undefined ? praiseEvery : shoutEvery
  const since = chilly ?? timeOf(state, config) - troubles.cold!.from
  if (!isTurnOf(since, every, config)) return guests
  const able = guests.filter(
    (guest) =>
      (chilly !== undefined || guest.plan === "sit") &&
      canShout(world, state, guest, config),
  )
  if (able.length === 0) return guests
  const turn = Math.floor(since / every)
  const lines = chilly === undefined ? COZY : FREEZING
  const speaker = able[turn % able.length]
  const says = { line: lines[turn % lines.length], since: step }
  return replaced(guests, speaker, { ...speaker, says })
}

const isUpInInn = (world: World, { plan, abed, place }: Guest): boolean =>
  !abed && plan !== "out" && !isInStreet(world, place)

/** The guests at the end of a step: what they say of the fire, and who minds that it is low. */
export const stepCold = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  if (!state.troubles.cold) return state.guests
  const { step } = state
  const guests = shared(
    state.guests,
    state.guests.map((guest) => withoutSaid(guest, ALL_SAID, step, config)),
  )
  if (!isCold(state, config)) return guests
  const minds =
    (chillyFor(state, config) ?? 0) >= config.troubles.cold.mindsAfter
  const minded = guests.map((guest): Guest =>
    minds && !guest.wasCold && isStayingOn(guest) && isUpInInn(world, guest)
      ? { ...guest, wasCold: true }
      : guest,
  )
  return speakOfFire(
    world,
    { ...state, guests: shared(guests, minded) },
    config,
  )
}
