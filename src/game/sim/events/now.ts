import type { Config } from "@/src/sim/config"
import { walkToGoal } from "@/src/sim/strolling"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { putAway } from "@/src/outside/town/sim/chest"
import { OWN_PLACES } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Town, WholeState } from "../state"
import type { NoteId } from "./lines"
import type { EventsNow, Walker } from "./state"

/* What the events of a town have in common, whatever it is that goes on. */

/** The state with this of its events changed. What is undefined is over. */
export const withEvents = (
  state: WholeState,
  more: Readonly<{ [K in keyof EventsNow]: EventsNow[K] | undefined }>,
): WholeState => {
  const { events: before, ...town } = state.town!
  const events = Object.fromEntries(
    Object.entries({ ...before, ...more }).filter(
      ([, each]) => each !== undefined,
    ),
  ) as EventsNow
  const isAny = Object.keys(events).length > 0
  return { ...state, town: { ...town, ...(isAny && { events }) } }
}

/** The same with something told to everybody. */
export const told = (
  state: WholeState,
  id: NoteId,
  more: Omit<NonNullable<EventsNow["note"]>, "id" | "since"> = {},
): WholeState =>
  withEvents(state, { note: { ...{ id, since: state.step }, ...more } })

const isAt = (one: Walker["place"], other: Walker["place"]) =>
  one.x === other.x && one.y === other.y

/** Somebody a step nearer to a place, and what they did to doors. */
export const walked = <T extends Walker>(
  world: World,
  state: WholeState,
  who: T,
  goal: Walker["place"],
  config: Config,
): Readonly<{ who: T; doors: WholeState["doors"]; isThere: boolean }> => {
  if (isAt(who.place, goal) && !who.through)
    return { who, doors: state.doors, isThere: true }
  const { place, through, doors } = walkToGoal(world, state, who, goal, config)
  const { through: _, ...rest } = who
  void _
  const next = { ...rest, place, ...(through && { through }) } as T
  return { who: next, doors, isThere: isAt(place, goal) && !through }
}

/** What a guest was about, which can't go on while they do as an event has them do. */
const LEFT_BEHIND: ReadonlySet<string> = new Set<keyof Guest>([
  ...(["doing", "abed", "seat", "says", "busyUntil"] as const),
  ...(["hungover", "shift", "cup", "noCoffee", "ill"] as const),
  ...(["outing", "leavesMess"] as const),
])

/** Somebody on their feet who has nothing else to do. */
export const upAndAbout = (guest: Guest): Guest => {
  const rest = Object.fromEntries(
    Object.entries(guest).filter(([each]) => !LEFT_BEHIND.has(each)),
  ) as Guest
  // Nobody rests on their feet.
  const tired = { ...guest.tired, isFalling: false }
  return { ...rest, plan: "stay", tired }
}

/** The state with a guest who is so now. */
export const withGuest = (state: WholeState, guest: Guest): WholeState => ({
  ...state,
  guests: state.guests.map((each) => (each.id === guest.id ? guest : each)),
})

/** The town with one of these more, where the inn has such things: in the chest, if it fits. */
export const gained = (town: Town, what: LootId): Town => {
  const put = OWN_PLACES.includes(what)
    ? null
    : putAway(town.chest, packOf([what]), () => true)
  if (put && put.pack.length === 0) return { ...town, chest: put.chest }
  const { stock } = town
  return { ...town, stock: { ...stock, [what]: stock[what] + 1 } }
}
