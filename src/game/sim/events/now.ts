import type { Config } from "@/src/sim/config"
import { walkToGoal } from "@/src/sim/strolling"
import type { World } from "@/src/sim/world"
import type { WholeState } from "../state"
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
