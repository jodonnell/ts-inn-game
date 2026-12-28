import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isNight } from "@/src/sim/bedtime"
import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { burnsInADay, TANK } from "../generator"
import { heldIn } from "../held"
import { besideGenerator } from "../places"
import type { WholeState } from "../state"
import { told, walked, withEvents } from "./now"
import { HOSE } from "./numbers"
import type { Hose } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * A guest gets fuel out of the generator with a hose, by night. Who walks in on them has it
 * paid for or put back. Otherwise there is less in it the next day, and wet drops lead to
 * a door.
 */

const mostOf = (state: WholeState) =>
  Math.floor((burnsInADay(state) * HOSE.share) / 100)

/** There has to be some left for the inn. */
const isWorthIt = (state: WholeState) =>
  (state.town?.tank ?? 0) > 2 * mostOf(state)

/** Somebody on their feet who has nothing else to do. */
const upAndAbout = (guest: Guest): Guest => {
  const { doing: _, abed: __, seat: ___, says: ____, ...rest } = guest
  void [_, __, ___, ____]
  // Nobody rests on their feet.
  const tired = { ...guest.tired, isFalling: false }
  return { ...rest, plan: "stay", tired }
}

const withGuest = (state: WholeState, guest: Guest): WholeState => ({
  ...state,
  guests: state.guests.map((each) => (each.id === guest.id ? guest : each)),
})

const start: TownEvent["start"] = (world, state, config) => {
  const town = state.town!
  const held = heldIn(town)
  const all = state.guests.filter(
    ({ id, room, plan }) =>
      room !== null && plan === "stay" && !held.includes(id),
  )
  if (all.length === 0 || !isWorthIt(state) || !besideGenerator(world, config))
    return state
  const guest = all[chance(town.seed, "hose", state.step, all.length)]
  // Out of bed, if they were in it.
  const place = guest.abed
    ? world.guestRooms[guest.room!].guestDestination
    : guest.place
  const who: Hose = {
    ...{ who: guest.id, does: "goes", since: state.step },
    ...{ took: 0, most: mostOf(state), drops: [] },
  }
  return withEvents(withGuest(state, { ...upAndAbout(guest), place }), {
    hose: who,
  })
}

const withTank = (state: WholeState, change: number): WholeState => {
  const town = state.town!
  const tank = Math.min(TANK.holds, Math.max(0, town.tank + change))
  return { ...state, town: { ...town, tank } }
}

const dripping = ({ drops, isCaught }: Hose, at: Guest, config: Config) => {
  const last = drops.at(-1)
  const far = HOSE.drips * config.unitsPerTile
  return isCaught ||
    drops.length >= HOSE.drops ||
    (last && farBetween(last, at.place) < far)
    ? drops
    : [...drops, at.place]
}

/** One step of the way there, of getting it out, or of the way back. */
const goesOn = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState => {
  const hose = state.town!.events!.hose!
  const guest = state.guests.find(({ id }) => id === hose.who)
  if (!guest || guest.room === null)
    return withEvents(state, { hose: undefined })
  if (hose.does === "siphons") {
    const gets = Math.min(
      Math.ceil(hose.most / HOSE.lasts),
      hose.most - hose.took,
      state.town!.tank,
    )
    return gets > 0
      ? withEvents(withTank(state, -gets), {
          hose: { ...hose, took: hose.took + gets },
        })
      : withEvents(state, { hose: { ...hose, does: "back" } })
  }
  const isGoing = hose.does === "goes"
  const goal = isGoing
    ? besideGenerator(world, config)!
    : world.guestRooms[guest.room].guestDestination
  const { who, doors, isThere } = walked(world, state, guest, goal, config)
  const next = { ...withGuest(state, who), doors }
  if (isGoing)
    return isThere
      ? told(
          withEvents(next, { hose: { ...hose, does: "siphons" } }),
          "hoseHeard",
        )
      : next
  const drops = dripping(hose, who, config)
  if (!isThere) return withEvents(next, { hose: { ...hose, drops } })
  return withEvents(next, {
    hose: hose.isCaught ? undefined : { ...hose, drops, does: "hides" },
  })
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const { hose, talks = {} } = state.town?.events ?? {}
  if (!hose) return state
  if (hose.does === "hides") {
    const now = timeOf(state, config)
    const days = dayOf(now, config) - todayOf({ step: hose.since }, config)
    const isDry =
      days > 1 || (days === 1 && minutesIntoDay(now, config) >= HOSE.dry)
    if (isDry) return withEvents(state, { hose: undefined })
    // As the first of them gets up.
    if (days < 1 || hose.isTold || isNight(state)) return state
    return told(
      withEvents(state, { hose: { ...hose, isTold: true } }),
      "hoseLess",
    )
  }
  // They stand there while somebody has words with them.
  if (Object.values(talks).some(({ who }) => who === hose.who)) return state
  let now = state
  for (let i = 0; i < many; i += 1) {
    const { does } = now.town?.events?.hose ?? {}
    if (!does || does === "hides") break
    now = goesOn(world, now, config)
  }
  return now
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const hose = town?.events?.hose
  const guest = guests.find(({ id }) => id === hose?.who)
  if (!hose || !guest || hose.isCaught || hose.does === "goes") return []
  const { id: who, place, abed } = guest
  if (hose.does !== "hides")
    return [{ who, place, line: "hoseCaught", isNews: true }]
  // Once there is something to be seen of it, and as long as they are up
  if (abed || !hose.isTold) return []
  return [{ who, place, line: "hoseFound", isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }, __, config) => {
  const hose = state.town?.events?.hose
  if (!hose || hose.isCaught) return state
  if (line !== "hoseCaught" && line !== "hoseFound") return state
  const earned = withEarned(state, HOSE.pays, todayOf(state, config))
  return withEvents(
    { ...state, earned },
    {
      hose:
        hose.does === "hides"
          ? undefined
          : { ...hose, does: "back", isCaught: true },
    },
  )
}

/** They put it back, and leave the next day. */
const walkedOff: TownEvent["walkedOff"] = (_, state, { line }, config) => {
  const hose = state.town?.events?.hose
  const guest = state.guests.find(({ id }) => id === hose?.who)
  if (!hose || !guest || hose.isCaught) return state
  // Then nobody asks them again.
  if (line === "hoseFound") return withEvents(state, { hose: undefined })
  if (line !== "hoseCaught") return state
  const checksOut = Math.min(guest.checksOut, todayOf(state, config) + 1)
  return withEvents(
    withGuest(withTank(state, hose.took), { ...guest, checksOut }),
    { hose: { ...hose, took: 0, does: "back", isCaught: true, drops: [] } },
  )
}

export const hose: TownEvent = {
  id: "hose",
  fromDay: 1,
  comes: HOSE.comes,
  may: isWorthIt,
  ...{ start, step, talkers, heardOut, walkedOff },
}
