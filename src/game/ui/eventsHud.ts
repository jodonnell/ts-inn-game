import { actOf } from "@/src/game/sim/acts"
import { isClogged } from "@/src/game/sim/air"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { EventAct } from "@/src/game/sim/events/acts"
import { eventLineOf, type NoteId } from "@/src/game/sim/events/lines"
import { FILTER } from "@/src/game/sim/events/numbers"
import { namedBy } from "@/src/game/sim/events/noMask"
import type { EventsNow, EventTalk, NoMask } from "@/src/game/sim/events/state"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { hasAtHand } from "@/src/game/sim/storeroom"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { numberOf } from "@/src/ui/hud/places"
import { worldOf } from "@/src/sim/wings"
import type { ReminderId } from "./eventWords"
import type { World } from "@/src/sim/world"

/* What is to be shown over the inn of what the day brought, worked out from the state. */

/** What somebody says who isn't asked, and who that is. */
export type Saying = Readonly<{ who: string }> &
  (
    | Readonly<{ says: "knocks" }>
    | Readonly<{ says: "counts"; number: number }>
    /** Somebody's name, by which of all there are, and what they make of that. */
    | Readonly<{ says: "names" | "isNamed"; number: number }>
    /** Who doesn't get a room, on their way out. */
    | Readonly<{ says: "sentAway"; number: number }>
  )

export type EventsHud = Readonly<{
  talk: (EventTalk & Readonly<{ isLast: boolean }>) | null
  act: EventAct | null
  sayings: readonly Saying[]
  note: Readonly<{
    id: NoteId
    what: LootId | null
    /** The number of a room. */
    room: string | null
  }> | null
  /** The filter of the scrubber is full, and how much of it is clean, in percent. */
  filter: Readonly<{ is: "coughs" | "stands"; clean: number }> | null
  /** Who isn't back from a walk, once it is told: the number of their room, and about where. */
  missing: Readonly<{ room: string; place: string | null }> | null
  /** What is to be kept in mind for as long as it holds, and the number of the room that it is of. */
  reminders: readonly Readonly<{ id: ReminderId; room: string | null }>[]
  /** Who is ill, for as long as they wait for medicine. */
  fever: Readonly<{
    room: string
    /** They have said what they need, */
    isTold: boolean
    /** there is some at the inn or in the player's backpack, */
    isHere: boolean
    /** and else about where, */
    place: string | null
    /** and at which full hour it is too late. */
    until: Readonly<{ hour: number; isTomorrow: boolean }>
  }> | null
}>

/** A number for each step so long, in steps, and of so many how long it is heard. */
const COUNTS = 30
const [KNOCKS, NAMES] = [
  { every: 160, lasts: 50 },
  { every: 300, lasts: 90 },
]
const isHeard = (steps: number, { every, lasts }: typeof KNOCKS) =>
  steps % every < lasts

/** Always the same for the same guest. */
const nameOf = (id: string) =>
  [...id].reduce((sum, each) => sum * 7 + each.charCodeAt(0), 0)

const saidBy = (
  world: World,
  { step, guests }: WholeState,
  who: NoMask,
): readonly Saying[] => {
  const steps = step - who.since
  if (who.does === "waits")
    return isHeard(steps, KNOCKS) ? [{ who: who.id, says: "knocks" }] : []
  if (who.does !== "isOdd") return []
  if (who.odd === "counts")
    return [
      { who: who.id, says: "counts", number: 1 + Math.floor(steps / COUNTS) },
    ]
  const named = who.odd === "names" ? namedBy(world, guests, who) : undefined
  if (!named) return []
  const number = nameOf(named.id)
  if (isHeard(steps, NAMES)) return [{ who: who.id, says: "names", number }]
  return isHeard(steps - NAMES.lasts, NAMES)
    ? [{ who: named.id, says: "isNamed", number }]
    : []
}

/** Only one of them is sent away. If nobody decides, both go by themselves. */
const sentAwayIn = ({ twoGroups }: EventsNow): readonly Saying[] => {
  if (twoGroups?.does !== "goes" || twoGroups.ones.length !== 1) return []
  const [{ id: who, look: number }] = twoGroups.ones
  return [{ who, says: "sentAway", number }]
}

const missingIn = (
  world: World,
  { town, guests }: WholeState,
): EventsHud["missing"] => {
  const wentOut = town?.events?.wentOut
  const room = guests.find(({ id }) => id === wentOut?.who)?.room
  const isOut = wentOut?.does === "isOut" || wentOut?.does === "sought"
  if (!town || !room || !isOut || !wentOut.isTold) return null
  const place = placeNameOf(mapOf(town.map), wentOut.at)
  return { room: numberOf(world, room), place }
}

const remindersIn = (
  world: World,
  { town, guests }: WholeState,
): EventsHud["reminders"] => {
  const { onlyOne, visit, ownAir, vote, walkAlong } = town?.events ?? {}
  const roomOf = (who: string | undefined) =>
    guests.find(({ id }) => id === who)?.room
  const room = roomOf(onlyOne?.guest)
  const walks = walkAlong?.does === "ready" && roomOf(walkAlong.who)
  return [
    ...(room ? [{ id: "onlyOne" as const, room: numberOf(world, room) }] : []),
    ...(visit?.of === "noDiner" && visit.does === "asks"
      ? [{ id: "noDiner" as const, room: null }]
      : []),
    ...(ownAir ? [{ id: "ownAir" as const, room: null }] : []),
    ...(vote?.voters ? [{ id: "vote" as const, room: null }] : []),
    ...(walks
      ? [{ id: "walkAlong" as const, room: numberOf(world, walks) }]
      : []),
  ]
}

const feverIn = (
  world: World,
  state: WholeState,
  id: string,
): EventsHud["fever"] => {
  const { town, guests } = state
  const fever = town?.events?.fever
  const room = guests.find((each) => each.id === fever?.who)?.room
  if (!town || !room || fever?.does !== "lies") return null
  if (fever.given !== undefined) return null
  const map = mapOf(town.map)
  const spot = map.spots.find(({ whenNeeded }) => whenNeeded === "medicine")
  const [ends, now] = [fever.until, timeOf(state, TOWN_CONFIG)]
  return {
    ...{ room: numberOf(world, room), isTold: fever.isTold === true },
    isHere: hasAtHand(town, id, "medicine"),
    place: spot ? placeNameOf(map, spot) : null,
    until: {
      hour: Math.floor(minutesIntoDay(ends, TOWN_CONFIG) / 60),
      isTomorrow: dayOf(ends, TOWN_CONFIG) > dayOf(now, TOWN_CONFIG),
    },
  }
}

const filterIn = (state: WholeState): EventsHud["filter"] => {
  const filter = state.town?.events?.filter
  if (!filter || filter.doneAt !== undefined) return null
  return {
    is: isClogged(state) ? "stands" : "coughs",
    clean: Math.floor((100 * filter.work) / FILTER.takes),
  }
}

export const eventsHudOf = (
  inn: World,
  state: WholeState,
  id: string,
): EventsHud | null => {
  const { town, players } = state
  const own = players.find((each) => each.id === id)
  if (!town?.events || !own || isOut(state, id)) return null
  const world = worldOf(inn, state)
  const { talks, note, noMask, count } = town.events
  const talk = talks?.[id]
  const act = actOf(world, state, own, TOWN_CONFIG)
  return {
    talk: talk
      ? { ...talk, isLast: talk.page + 1 >= eventLineOf(talk.line).pages }
      : null,
    act: act?.kind === "event" && own.inBed === undefined ? act.act : null,
    sayings: [
      ...(noMask ? saidBy(world, state, noMask) : []),
      ...sentAwayIn(town.events),
      ...(count?.does === "knocks"
        ? [
            {
              ...{ who: count.who, number: count.did + 1 },
              says: "counts" as const,
            },
          ]
        : []),
    ],
    note: note
      ? {
          ...{ id: note.id, what: note.what ?? null },
          room: note.room ? numberOf(world, note.room) : null,
        }
      : null,
    missing: missingIn(world, state),
    filter: filterIn(state),
    reminders: remindersIn(world, state),
    fever: feverIn(world, state, id),
  }
}
