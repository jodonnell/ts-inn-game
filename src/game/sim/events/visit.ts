import { MINUTES_PER_DAY } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { insideFrontDoor } from "@/src/sim/ways"
import type { Place, World } from "@/src/sim/world"
import type { WholeState } from "../state"
import { oneOf } from "./guests"
import { walked, withEvents } from "./now"
import { VISIT } from "./numbers"
import type { Asking, Visit } from "./state"

/*
 * Some who come in from the road, stand somewhere, and ask for something. They wait for so long,
 * and go again. What they ask for, and what comes of it, is said by the event that they are of.
 */

/** Those of one event, if they are here. */
export const visitOf = (
  { town }: Pick<WholeState, "town">,
  of: Asking,
): Visit | undefined => {
  const visit = town?.events?.visit
  return visit?.of === of ? visit : undefined
}

/** The state with so many just inside the front door, or null while others are here. */
export const arriving = (
  world: World,
  state: WholeState,
  of: Asking,
  many = 1,
): WholeState | null => {
  const place = insideFrontDoor(world)
  if (!place || !world.wayOut || state.town?.events?.visit) return null
  const looks = Array.from({ length: VISIT.looks }, (_, i) => i + 1)
  const isThere = (look: number) =>
    state.guests.some((guest) => guest.look === look)
  // Those who look like nobody who is here come first.
  const all = [
    ...looks.filter((look) => !isThere(look)),
    ...looks.filter(isThere),
  ]
  const free = Math.max(1, looks.filter((look) => !isThere(look)).length)
  const first = all.indexOf(oneOf(state, of, all.slice(0, free))!)
  const ones = Array.from({ length: many }, (_, i) => ({
    ...{ id: `visitor-${i + 1}`, place },
    look: all[(first + i) % all.length],
  }))
  return withEvents(state, {
    visit: { ...{ of, ones, does: "comes" }, since: state.step },
  })
}

/** The state with them on their way out. */
export const seenOff = (state: WholeState): WholeState => {
  const { visit } = state.town!.events!
  return withEvents(state, {
    visit: { ...visit!, does: "goes", since: state.step },
  })
}

/** All of them a step nearer to where they go. */
const goingOn = (
  world: World,
  state: WholeState,
  visit: Visit,
  stands: readonly Place[],
  config: Config,
): WholeState => {
  const isGoing = visit.does === "goes"
  let { doors } = state
  let areThere = true
  const ones = visit.ones.flatMap((one, i) => {
    const goal = isGoing ? world.wayOut! : stands[i % stands.length]
    const next = walked(world, { ...state, doors }, one, goal, config)
    doors = next.doors
    areThere &&= next.isThere
    return isGoing && next.isThere ? [] : [next.who]
  })
  const asks = { does: "asks", since: state.step } as const
  const next = { ...visit, ones, ...(!isGoing && areThere && asks) }
  return withEvents(
    { ...state, doors },
    { visit: ones.length > 0 ? next : undefined },
  )
}

/** What they do in a step, or in many: they come to their places, wait for so many minutes, and go. */
export const stepVisit = (
  world: World,
  state: WholeState,
  of: Asking,
  { stands, waits }: Readonly<{ stands: readonly Place[]; waits: number }>,
  many: number,
  config: Config,
): WholeState => {
  const visit = visitOf(state, of)
  if (!visit) return state
  const most = (waits * config.stepsPerDay) / MINUTES_PER_DAY
  if (visit.does === "asks" && state.step - visit.since >= most)
    return seenOff(state)
  let now = state
  for (let i = 0; i < many; i += 1) {
    const each = visitOf(now, of)
    if (!each || each.does === "asks") break
    now = goingOn(world, now, each, stands, config)
  }
  return now
}
