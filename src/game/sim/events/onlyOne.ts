import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isFull } from "@/src/sim/freeRooms"
import { withEarned } from "@/src/sim/money"
import type { WholeState } from "../state"
import { minding } from "./guests"
import { movedIn, roomFor, standsIn } from "./housing"
import { told, withEvents } from "./now"
import { ONLY_ONE } from "./numbers"
import type { TownEvent } from "./townEvent"
import { arriving, stepVisit, visitOf } from "./visit"

/*
 * Somebody can't stand others. They pay a lot, late in the evening, if nobody else has got a
 * room by then.
 */

/** All who have a room, also those who have come to live here. */
const housed = ({
  guests,
  livedIn = {},
}: Pick<WholeState, "guests" | "livedIn">): readonly string[] => [
  ...guests
    .filter(({ room, plan }) => room !== null && plan !== "leave")
    .map(({ id }) => id),
  ...Object.values(livedIn),
]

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
  const there = housed(state)
  if (!there.includes(guest)) return over
  const isKept =
    minutesIntoDay(now, config) >= ONLY_ONE.until ||
    dayOf(now, config) > todayOf({ step: since }, config)
  if (isKept) {
    const earned = withEarned(over, ONLY_ONE.pays, todayOf(state, config))
    return told({ ...over, earned }, "onlyOneKept")
  }
  if (there.every((id) => id === guest || others.includes(id))) return state
  return told(
    minding(over, ({ id }) => id === guest),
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
  const others = housed(state)
  const next = movedIn(world, state, visit.ones[0], room, config)
  return withEvents(next, {
    visit: undefined,
    onlyOne: { guest: next.guests.at(-1)!.id, since: state.step, others },
  })
}

export const onlyOne: TownEvent = {
  id: "only-one",
  // Rooms are scarce on the days before, and so nobody would say yes.
  fromDay: 2,
  comes: ONLY_ONE.comes,
  ...{ start, step, talkers, heardOut },
}
