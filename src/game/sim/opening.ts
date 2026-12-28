import { inputOf, NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { stepsIn } from "@/src/sim/clock"
import type { GameOptions } from "@/src/sim/createGame"
import { isBedOfPlayers } from "@/src/sim/onTheFloor"
import { generatorIn, runDry } from "@/src/sim/power"
import { middleOf, roomAt, type World } from "@/src/sim/world"
import { OPENING, TOWN_CONFIG } from "./config"
import { FIRST_DAY, firstMorning } from "./firstMorning"
import { doorsTo } from "./theWay"
import type { Opening, Town, WholeState } from "./state"

/*
 * What a new game with a town opens with, in the night before the first morning: the
 * generator has run dry. Nothing that comes of it lasts. Once it is over, or as soon as
 * all want to skip it, the first morning begins, always the same: see firstMorning.ts. So
 * the rules of the inn go on in it only as far as somebody walks through a dark house, and
 * all other rules needn't know of it.
 *
 * Nor does the clock: step 0 is the first of that morning. Until then `step` stays there,
 * and only `ahead` counts, so whatever takes its time in the opening goes by `momentOf`.
 */

/** What somebody chooses who wants to skip it, whatever goes on. */
export const SKIP_OPENING = "skip-opening"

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
  return {
    ...{ ...morning, power: runDry({ step: morning.step, power: null }).power },
    doors: { ...morning.doors, ...Object.fromEntries(openFor(world, morning)) },
    noVacancy: true,
    town: {
      ...morning.town!,
      tank: 0,
      opening: { at: "wakes", since: momentOf(morning), skips: [] },
    },
  }
}

/** The step at which it is that evening, for the power to have been out for long. */
const EVENING = Math.round(
  stepsIn(OPENING.evening - TOWN_CONFIG.startMinute, TOWN_CONFIG),
)

/** Players as they lie in the beds of their room, each in their own as long as there is one. */
const inTheirBeds = ({ rooms }: World, { players }: WholeState) => {
  const beds = Object.values(rooms).flatMap(({ furniture }) =>
    furniture.filter(isBedOfPlayers),
  )
  return players.map((player, i) =>
    beds[i]
      ? { ...player, inBed: FIRST_DAY, place: middleOf(beds[i]) }
      : player,
  )
}

/**
 * The same as it is to be drawn: in the night, though the clock hasn't begun to go, and in
 * bed until they get up.
 */
export const atNight = (world: World, state: WholeState): WholeState => {
  const opening = state.town?.opening
  if (!opening) return state
  const { at, since } = opening
  const now = momentOf(state)
  const isLying = at === "wakes" && now - since < OPENING.lies
  return {
    ...{ ...state, step: EVENING + now },
    ...(isLying && { players: inTheirBeds(world, state) }),
  }
}

/** The first morning, a moment after this one. */
const over = (world: World, state: WholeState, town: Town): WholeState => {
  const players = state.players.map(({ id }) => id)
  const morning = firstMorning(world, { seed: town.seed, players })
  return { ...morning, ahead: momentOf(state) + 1 - morning.step }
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
  ...{ players: next.players, doors: next.doors },
  ahead: momentOf(was) + 1 - was.step,
})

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
  return { ...next, town: { ...town, opening: now } }
}
