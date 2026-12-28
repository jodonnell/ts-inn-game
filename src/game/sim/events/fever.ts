import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isInBed, spotInBed, bedOf, wayToBed } from "@/src/sim/beds"
import { MINUTES_PER_DAY, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { payBill } from "@/src/sim/checkingOut"
import { withLinenUsed } from "@/src/sim/linen"
import { withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { withTip, type Tip } from "../barter"
import { heldIn } from "../held"
import { portionsOf, withFewer } from "../portions"
import { isAnywhere } from "../projects"
import type { Town, WholeState } from "../state"
import { regularOfGuest } from "../stories/regulars"
import { handedOver, hasAtHand } from "../storeroom"
import type { EventLineId } from "./lines"
import { told, upAndAbout, walked, withEvents, withGuest } from "./now"
import { FEVER } from "./numbers"
import type { Fever } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * A guest falls ill, whichever one is there. They go to bed, and have to have medicine by the
 * next evening. Then they get better day by day: see `stepPatient` in home.ts. If not, a car comes
 * for them.
 */

/** What somebody may be about who is at the inn, and stays there. */
const ABOUT: readonly Guest["plan"][] = [
  ...(["stay", "goSit", "sit", "stand", "goUp"] as const),
  ...(["getCoffee", "atMachine"] as const),
]

/** Whether somebody could fall ill now: not who is out, nor on the day they leave. */
const canFallIll = (
  { room, plan, checksOut, works }: Guest,
  today: number,
): boolean =>
  room !== null && ABOUT.includes(plan) && !works && checksOut > today

const start: TownEvent["start"] = (world, state, config) => {
  const town = state.town!
  const held = heldIn(town)
  const today = todayOf(state, config)
  const all = state.guests.filter(
    (guest) =>
      !held.includes(guest.id) &&
      !regularOfGuest(state, guest.id) &&
      canFallIll(guest, today) &&
      bedOf(world, guest.room!),
  )
  if (all.length === 0) return state
  const { step } = state
  const guest = all[chance(town.seed, "fever", step, all.length)]
  // Out of bed, if they were in it.
  const place = isInBed(guest)
    ? world.guestRooms[guest.room!].guestDestination
    : guest.place
  const fever: Fever = {
    ...{ who: guest.id, does: "goes", since: step },
    until: (today + 1) * MINUTES_PER_DAY + FEVER.until,
  }
  const next = withEvents(withGuest(state, { ...upAndAbout(guest), place }), {
    fever,
  })
  return { ...next, town: { ...next.town!, fevered: today } }
}

/** One step of the way to their bed. */
const goesOn = (
  world: World,
  state: WholeState,
  fever: Fever,
  config: Config,
): WholeState => {
  const guest = state.guests.find(({ id }) => id === fever.who)!
  const room = guest.room!
  const way = wayToBed(world, state.doors, room, guest.place, config)
  const goal = way?.beside ?? world.guestRooms[room].guestDestination
  const { who, doors, isThere } = walked(world, state, guest, goal, config)
  if (!isThere) return { ...withGuest(state, who), doors }
  const inBed: Guest = {
    ...{ ...who, doing: "reading", ill: true },
    place: way?.down ?? spotInBed(bedOf(world, room)!, 0),
    busyUntil: Math.floor(timeOf(state, config)),
  }
  const lies = withEvents(
    { ...withGuest(state, inBed), doors },
    { fever: { ...fever, does: "lies" } },
  )
  return told(lies, "feverComes", { room })
}

/** They get up and go down to the car, with nothing to pay. */
const fetched = (
  world: World,
  state: WholeState,
  fever: Fever,
  config: Config,
): WholeState => {
  const guest = state.guests.find(({ id }) => id === fever.who)!
  const room = guest.room!
  const goes = withGuest(state, {
    ...{ ...upAndAbout(guest), plan: "checkOut", takenIll: true },
    place: world.guestRooms[room].guestDestination,
    unanswered: 0,
    checksOut: Math.min(guest.checksOut, todayOf(state, config)),
  })
  const left = withLinenUsed(world, goes, room)
  const paid = payBill(left, guest.id, null, state.step, config)
  return told(
    withEvents(paid, {
      fever: { ...fever, does: "leaves", since: state.step },
    }),
    ...(["feverTaken", { room }] as const),
  )
}

/** The car, which drives off once they are in it. */
const drivesOff = (state: WholeState, fever: Fever): WholeState => {
  const { goneAt } = fever
  if (goneAt === undefined)
    return state.guests.some(({ id }) => id === fever.who)
      ? state
      : withEvents(state, { fever: { ...fever, goneAt: state.step } })
  return state.step - goneAt < FEVER.drives
    ? state
    : withEvents(state, { fever: undefined })
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const fever = state.town?.events?.fever
  if (!fever) return state
  if (fever.does === "leaves") return drivesOff(state, fever)
  const guest = state.guests.find(({ id }) => id === fever.who)
  if (!guest || guest.room === null)
    return withEvents(state, { fever: undefined })
  if (fever.does === "lies") {
    const isLate = timeOf(state, config) >= fever.until
    return isLate && fever.given === undefined
      ? fetched(world, state, fever, config)
      : state
  }
  let now = state
  for (let i = 0; i < many; i += 1) {
    if (now.town!.events!.fever!.does !== "goes") break
    now = goesOn(world, now, fever, config)
  }
  return now
}

const talkers: TownEvent["talkers"] = (_, { town, guests }, __, playerId) => {
  const fever = town?.events?.fever
  const guest = guests.find(({ id }) => id === fever?.who)
  if (!town || !fever || !guest || fever.does === "goes") return []
  const { id: who, place } = guest
  const says = (line: EventLineId, isNews = true) => [
    { who, place, line, isNews },
  ]
  if (fever.does === "leaves") return says("feverGoes")
  if (fever.isUp) return says("feverUp")
  if (fever.given !== undefined) return says("feverBetter", false)
  if (!fever.isTold) return says("feverAsks")
  if (hasAtHand(town, playerId, "medicine")) return says("feverGets")
  return !fever.water && withGlass(town, playerId)
    ? says("feverThirsts", false)
    : says("feverWaits", false)
}

const heardOut: TownEvent["heardOut"] = (_, state, talk, playerId, config) => {
  const town = state.town!
  const fever = town.events?.fever
  if (!fever || fever.who !== talk.who) return state
  // A friend beside them may have been a moment sooner.
  if (fever.given !== undefined && talk.line === "feverGets") return state
  if (
    talk.line === "feverThirsts" &&
    (fever.water || fever.given !== undefined)
  )
    return state
  /** With this left, if they had any, and what comes of that. */
  const having = (left: Town | null, more: Partial<Fever>): WholeState =>
    left
      ? withEvents({ ...state, town: left }, { fever: { ...fever, ...more } })
      : state
  const { until } = fever
  const today = todayOf(state, config)
  switch (talk.line) {
    case "feverAsks":
      return withEvents(state, { fever: { ...fever, isTold: true } })
    case "feverThirsts":
      return having(withGlass(town, playerId), {
        ...{ water: true, until: until + FEVER.water },
      })
    case "feverGets":
      return having(handedOver(town, playerId, "medicine"), {
        given: today,
      })
    case "feverUp": {
      const well = state.guests.map((each): Guest =>
        each.id === fever.who ? { ...each, nursed: true } : each,
      )
      return withEvents(
        {
          ...{ ...state, guests: well, town: withTip(town, fever.who) },
          earned: withEarned(state, FEVER.pays, today),
        },
        { fever: undefined },
      )
    }
    default:
      return state
  }
}

/** The town with a portion less, of what the inn has or else of a box that this player has brought. */
const withGlass = (town: Town, playerId: string): Town | null => {
  if (portionsOf(town, "water") > 0) return withFewer(town, 1, "water")
  const left = handedOver(town, playerId, "water")
  if (!left) return null
  const { stock } = left
  const opened = { ...left, stock: { ...stock, water: stock.water + 1 } }
  return withFewer(opened, 1, "water")
}

/** What has to lie out there, as somebody at the inn needs it and nobody has any. */
export const neededOutside = (town: Town): readonly Tip[] => {
  const { fever } = town.events ?? {}
  const what = "medicine"
  if (!fever || fever.does === "leaves" || fever.given !== undefined) return []
  if (isAnywhere(town, what)) return []
  return mapOf(town.map).spots.flatMap(({ id: spot, whenNeeded }) =>
    whenNeeded === what ? [{ spot, what }] : [],
  )
}

export const fever: TownEvent = {
  id: "fever",
  fromDay: FEVER.fromDay,
  comes: FEVER.comes,
  // The first comes to every game.
  must: ({ town }, day) =>
    town !== undefined && town.fevered === undefined && day >= FEVER.fromDay,
  may: ({ town }, day) =>
    town?.fevered !== undefined && day >= town.fevered + FEVER.apart,
  ...{ start, step, talkers, heardOut },
}
