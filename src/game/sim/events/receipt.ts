import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { moneyOf, withCost } from "@/src/sim/money"
import type { World } from "@/src/sim/world"
import { findRoom, roomAt } from "@/src/sim/world"
import type { WholeState } from "../state"
import { minding } from "./guests"
import { standsIn } from "./housing"
import { told } from "./now"
import { RECEIPT } from "./numbers"
import type { TownEvent } from "./townEvent"
import { arriving, seenOff, stepVisit, visitOf } from "./visit"

/*
 * Somebody has stayed here once, and wants their money back. As long as they don't have it they
 * stand in the lobby and tell one guest after another why.
 */

const start: TownEvent["start"] = (world, state, config) => {
  if (standsIn(world, config).length === 0) return state
  const came = arriving(world, state, "receipt")
  return came ? told(came, "receiptCame") : state
}

/** The state once they have told whoever is nearest to them, and hasn't heard it yet. */
const tellingOne = (world: World, state: WholeState): WholeState => {
  const [{ place }] = visitOf(state, "receipt")!.ones
  const lobby = roomAt(world, world.desk)
  const [nearest] = state.guests
    .filter(
      (each) =>
        each.room !== null &&
        !each.unsettled &&
        findRoom(world, each.place) === lobby,
    )
    .toSorted(
      (one, other) =>
        farBetween(one.place, place) - farBetween(other.place, place),
    )
  if (!nearest) return state
  return told(
    minding(state, ({ id }) => id === nearest.id),
    "receiptHeard",
  )
}

/** Every so often one more, but nobody while a player hears them out. */
const telling = (
  world: World,
  state: WholeState,
  many: number,
  config: Config,
): WholeState => {
  const visit = visitOf(state, "receipt")
  if (visit?.does !== "asks") return state
  const { talks = {} } = state.town!.events!
  if (Object.values(talks).some(({ who }) => who === visit.ones[0].id))
    return state
  const every = (RECEIPT.tells * config.stepsPerDay) / MINUTES_PER_DAY
  const turns = (step: number) =>
    Math.max(0, Math.floor((step - visit.since) / every))
  return turns(state.step) > turns(state.step - many)
    ? tellingOne(world, state)
    : state
}

const step: TownEvent["step"] = (world, state, many, config) =>
  visitOf(state, "receipt")
    ? stepVisit(
        ...([world, telling(world, state, many, config), "receipt"] as const),
        { stands: standsIn(world, config).slice(0, 1), waits: RECEIPT.waits },
        ...([many, config] as const),
      )
    : state

const talkers: TownEvent["talkers"] = (_, state) => {
  const visit = visitOf(state, "receipt")
  if (visit?.does !== "asks") return []
  const [{ id: who, place }] = visit.ones
  const line = moneyOf(state) < RECEIPT.wants ? "receiptWaits" : "receiptAsks"
  return [{ who, place, line, isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const isThere = visitOf(state, "receipt")?.does === "asks"
  if (line !== "receiptAsks" || !isThere || moneyOf(state) < RECEIPT.wants)
    return state
  return told(seenOff(withCost(state, RECEIPT.wants)), "receiptPaid")
}

export const receipt: TownEvent = {
  id: "receipt",
  // By then there is some money, and there are some to tell.
  fromDay: 2,
  comes: RECEIPT.comes,
  ...{ start, step, talkers, heardOut },
}
