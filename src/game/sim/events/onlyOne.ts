import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isFull } from "@/src/sim/freeRooms"
import { moneyOf, withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import type { WholeState } from "../state"
import { minding } from "./guests"
import { movedIn, roomFor, standsIn } from "./housing"
import { told, withEvents } from "./now"
import { ONLY_ONE } from "./numbers"
import type { TownEvent } from "./townEvent"
import { arriving, stepVisit, visitOf } from "./visit"

/*
 * Somebody can't stand others. They pay a lot, at once, if nobody else gets a room that day. If
 * somebody does, they have it back.
 */

const housed = (guests: readonly Guest[]): readonly string[] =>
  guests
    .filter(({ room, plan }) => room !== null && plan !== "leave")
    .map(({ id }) => id)

const start: TownEvent["start"] = (world, state, config) => {
  if (
    standsIn(world, config).length === 0 ||
    isFull(world, state.guests, state)
  )
    return state
  const came = arriving(world, state, "onlyOne")
  return came ? told(came, "onlyOneCame") : state
}

/** The state after a step in which nobody else was to get a room. */
const stepPromise = (state: WholeState, config: Config): WholeState => {
  const promise = state.town?.events?.onlyOne
  if (!promise) return state
  const { guest, since, others } = promise
  const now = timeOf(state, config)
  const over = withEvents(state, { onlyOne: undefined })
  const there = housed(state.guests)
  if (!there.includes(guest)) return over
  const day = todayOf(state, config)
  const isKept =
    minutesIntoDay(now, config) >= ONLY_ONE.until ||
    dayOf(now, config) > todayOf({ step: since }, config)
  if (isKept) return told(over, "onlyOneKept")
  if (there.every((id) => id === guest || others.includes(id))) return state
  const back = Math.min(ONLY_ONE.pays, Math.max(0, moneyOf(state)))
  const poorer = { ...over, earned: withEarned(state, -back, day) }
  return told(
    minding(poorer, ({ id }) => id === guest),
    "onlyOneBroken",
  )
}

const step: TownEvent["step"] = (world, state, many, config) =>
  stepPromise(
    stepVisit(
      ...([world, state, "onlyOne"] as const),
      { stands: standsIn(world, config).slice(0, 1), waits: ONLY_ONE.waits },
      ...([many, config] as const),
    ),
    config,
  )

const talkers: TownEvent["talkers"] = (world, state) => {
  const visit = visitOf(state, "onlyOne")
  if (visit?.does !== "asks") return []
  const isReady = roomFor(world, state) !== undefined
  return visit.ones.map(({ id: who, place }) => ({
    ...{ who, place, isNews: true },
    line: isReady ? "onlyOneAsks" : "onlyOneWaits",
  }))
}

const heardOut: TownEvent["heardOut"] = (world, state, { line }, _, config) => {
  const visit = visitOf(state, "onlyOne")
  const room = roomFor(world, state)
  if (line !== "onlyOneAsks" || visit?.does !== "asks" || !room) return state
  const others = housed(state.guests)
  const next = movedIn(world, state, visit.ones[0], room, config)
  const day = todayOf(state, config)
  return withEvents(
    { ...next, earned: withEarned(next, ONLY_ONE.pays, day) },
    {
      visit: undefined,
      onlyOne: { guest: next.guests.at(-1)!.id, since: state.step, others },
    },
  )
}

export const onlyOne: TownEvent = {
  id: "only-one",
  // Rooms are scarce on the days before, and so nobody would say yes.
  fromDay: 2,
  comes: ONLY_ONE.comes,
  ...{ start, step, talkers, heardOut },
}
