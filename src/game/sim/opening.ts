import { inputOf, NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { stepsIn, timeOf } from "@/src/sim/clock"
import type { GameOptions } from "@/src/sim/createGame"
import { generatorIn, runDry } from "@/src/sim/power"
import type { Guest } from "@/src/sim/state"
import { roomAt, type World } from "@/src/sim/world"
import { OPENING, TOWN_CONFIG } from "./config"
import { firstMorning } from "./firstMorning"
import { doorsTo } from "./theWay"
import type { Opening, Town, WholeState } from "./state"

/*
 * What a new game with a town opens with, on the evening before the first morning: the
 * generator has run dry. Nothing that comes of it lasts. Once it is over, or as soon as
 * all want to skip it, the first morning begins, always the same: see firstMorning.ts. So
 * the rules of the inn go on in it only as far as somebody walks through a dark house, and
 * all other rules needn't know of it.
 */

/** What somebody chooses who wants to skip it, whatever goes on. */
export const SKIP_OPENING = "skip-opening"

const { begins, until, darkFor } = OPENING
/** The step at so many minutes after midnight, on the day that the game begins. */
const stepAt = (minute: number) =>
  Math.round(stepsIn(minute - TOWN_CONFIG.startMinute, TOWN_CONFIG))

/** The guest who is asleep already, as they are on the evening before. */
const evenEarlier = (guest: Guest, now: number): Guest => {
  const then = <T extends Readonly<{ at: number }>>(meter: T): T => ({
    ...meter,
    at: Math.min(meter.at, now),
  })
  const { tired, restless, craving } = guest
  return {
    ...{ ...guest, tired: then(tired), restless: then(restless) },
    ...(craving && { craving: then(craving) }),
  }
}

/** The doors on the way to the generator, open for what there is behind them to be seen. */
const openFor = (world: World, { players: [{ place }] }: WholeState) => {
  const generator = generatorIn(world)
  const way = generator && doorsTo(world, roomAt(world, place), generator.room)
  return (way ?? []).map(({ id }) => [id, true] as const)
}

export const openingInTown = (
  world: World,
  options: GameOptions,
): WholeState => {
  const morning = firstMorning(world, options)
  const step = stepAt(begins)
  const { power } = runDry({ step: stepAt(begins - darkFor), power: null })
  const now = timeOf({ ...morning, step }, TOWN_CONFIG)
  return {
    ...{ ...morning, step, power },
    guests: morning.guests.map((guest) => evenEarlier(guest, now)),
    fire: { ...morning.fire, fed: now - TOWN_CONFIG.fire.lasts },
    doors: { ...morning.doors, ...Object.fromEntries(openFor(world, morning)) },
    noVacancy: true,
    town: {
      ...morning.town!,
      tank: 0,
      opening: { at: "wakes", since: step, skips: [] },
    },
  }
}

/** The first morning, a moment after this one. */
const over = (world: World, state: WholeState, town: Town): WholeState => {
  const players = state.players.map(({ id }) => id)
  const morning = firstMorning(world, { seed: town.seed, players })
  const ahead = momentOf(state) + 1 - morning.step
  return ahead > 0 ? { ...morning, ahead } : morning
}

/** Who has asked to skip it by now. */
const skipping = ({ skips }: Opening, inputs: Inputs): Opening["skips"] => {
  const asks = Object.keys(inputs).filter(
    (id) => inputOf(inputs, id).choice === SKIP_OPENING && !skips.includes(id),
  )
  return asks.length > 0 ? [...skips, ...asks] : skips
}

/** What goes on in the inn: people walk, and doors open. Nobody comes, calls or wakes up. */
const inTheDark = (was: WholeState, next: WholeState): WholeState => ({
  ...was,
  ...{ step: next.step, players: next.players, doors: next.doors },
})

/** The same moment as early in the evening again, once it would soon get light. */
const stillDark = (state: WholeState): WholeState => {
  if (state.step < stepAt(until)) return state
  const back = stepAt(until) - stepAt(begins)
  return {
    ...{ ...state, step: state.step - back },
    ahead: (state.ahead ?? 0) + back,
  }
}

/** Where they are in it a step later. */
const goesOn = (opening: Opening, now: number): Opening =>
  opening.at === "wakes" && now - opening.since >= OPENING.wakes
    ? { ...opening, at: "seeks", since: now }
    : opening

/** What players do, given where they are in it. */
const inputsIn = ({ at }: Opening, inputs: Inputs): Inputs =>
  Object.fromEntries(
    Object.keys(inputs).map((id) => {
      const { away, ...input } = inputOf(inputs, id)
      const does = at === "wakes" ? NO_INPUT : { ...input, choice: null }
      return [id, { ...does, ...(away && { away }) }]
    }),
  )

export const stepOpening = (
  world: World,
  was: WholeState,
  town: Town,
  opening: Opening,
  inputs: Inputs,
  /** A step by the usual rules. */
  usual: (state: WholeState, inputs: Inputs) => WholeState,
): WholeState => {
  const skips = skipping(opening, inputs)
  const there = was.players.filter(({ id }) => !inputOf(inputs, id).away)
  if (there.length > 0 && there.every(({ id }) => skips.includes(id)))
    return over(world, was, town)
  const next = inTheDark(was, usual(was, inputsIn(opening, inputs)))
  const now = goesOn({ ...opening, skips }, momentOf(next))
  return stillDark({ ...next, town: { ...town, opening: now } })
}
