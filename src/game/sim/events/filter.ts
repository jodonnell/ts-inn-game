import { inputOf, type Inputs } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { generatorIn } from "@/src/sim/power"
import { isInReach } from "@/src/sim/reach"
import type { Player } from "@/src/sim/state"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { graceOf } from "../air"
import { isOut } from "../people"
import { pieceIn } from "../places"
import type { WholeState } from "../state"
import { told, withEvents } from "./now"
import { FILTER } from "./numbers"
import type { TownEvent } from "./townEvent"

/*
 * The filter of the scrubber is full. It coughs, and stands still after an hour, or two if it is a bigger one, until
 * somebody has cleaned it by hand. That can be left and gone on with. See air.ts for what
 * becomes of the air meanwhile.
 */

/** Whether somebody there can reach the scrubber, and is nearer to it than to the generator. */
const isAtScrubber = (world: World, from: Place, config: Config): boolean => {
  const found = pieceIn(world, "scrubber")
  if (
    !found ||
    findRoom(world, from) !== found.room ||
    !isInReach(from, found.area, config)
  )
    return false
  const other = generatorIn(world)
  return (
    !other ||
    farBetween(from, middleOf(found.area)) <
      farBetween(from, middleOf(other.area))
  )
}

/** Whether E held by this player cleans it. */
export const canClean = (
  world: World,
  state: WholeState,
  { id, place, inBed, talk, page }: Player,
  config: Config,
): boolean => {
  const { events, talks, looks } = state.town ?? {}
  return (
    events?.filter !== undefined &&
    events.filter.doneAt === undefined &&
    !isOut(state, id) &&
    inBed === undefined &&
    !talk &&
    !page &&
    !talks?.[id] &&
    !events.talks?.[id] &&
    !looks?.[id] &&
    isAtScrubber(world, place, config)
  )
}

/** The state once whoever holds E at it has gone on with it, and what else they do. */
export const stepCleaning = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  config: Config,
): Readonly<{ state: WholeState; inputs: Inputs }> => {
  const filter = state.town?.events?.filter
  if (!filter || filter.doneAt !== undefined) return { state, inputs }
  const at = state.players.filter((player) => {
    const { interactHeld, away } = inputOf(inputs, player.id)
    return interactHeld && !away && canClean(world, state, player, config)
  })
  if (at.length === 0) return { state, inputs }
  const work = Math.min(FILTER.takes, filter.work + at.length)
  const isDone = work === FILTER.takes
  const next = withEvents(state, {
    filter: { ...filter, work, ...(isDone && { doneAt: state.step }) },
  })
  const others = at.map(({ id }) => [
    id,
    { ...inputOf(inputs, id), interactPressed: false, interactHeld: false },
  ])
  return {
    state: isDone ? told(next, "filterClean") : next,
    inputs: { ...inputs, ...(Object.fromEntries(others) as Inputs) },
  }
}

/** Whether it is full already, and nobody has cleaned it yet. */
const isFull = ({ town }: WholeState): boolean =>
  town?.events?.filter !== undefined && town.events.filter.doneAt === undefined

const start: TownEvent["start"] = (world, state) =>
  pieceIn(world, "scrubber") && !isFull(state)
    ? told(
        withEvents(state, { filter: { since: state.step, work: 0 } }),
        "filterCoughs",
      )
    : state

const step: TownEvent["step"] = (_, state, __, config) => {
  const filter = state.town?.events?.filter
  if (!filter) return state
  const { since, doneAt, isTold } = filter
  if (doneAt !== undefined) {
    const [then, now] = [{ step: doneAt }, state].map((when) =>
      dayOf(timeOf(when, config), config),
    )
    return now > then ? withEvents(state, { filter: undefined }) : state
  }
  if (isTold || state.step - since < graceOf(state)) return state
  return told(
    withEvents(state, { filter: { ...filter, isTold: true } }),
    "filterStands",
  )
}

export const filter: TownEvent = {
  id: "filter",
  fromDay: 1,
  comes: FILTER.comes,
  ...{ start, step },
}
