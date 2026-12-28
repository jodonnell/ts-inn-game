import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { seatWith, takenSeats, type Seat, type Seated } from "@/src/sim/seats"
import type { Guest } from "@/src/sim/state"
import { walkToGoal } from "@/src/sim/strolling"
import { AS_GUEST } from "@/src/sim/townSeen"
import type { Place, World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import type { LineId } from "@/src/outside/town/sim/lines"
import { RESCUED, type RescuedId } from "@/src/outside/town/sim/place"
import { walkersOf } from "./events/people"
import { heldIn } from "./held"
import { bakesAt, lobbySeats } from "./places"
import { innHas } from "./storeroom"
import type { Resident, Town, WholeState } from "./state"

/*
 * Those who were brought home, and live at the inn from then on. All rules are for whoever it
 * is: what is different of each is in `RESIDENTS`, and there only.
 */

type Routine = readonly Readonly<{ from: number; at: "work" | "seat" }>[]

/** What there is of one of them besides what they look like: see `LOOKS` in ../render. */
export type Who = Readonly<{
  /** Which of all looks they have, counted from 1 as all are: see lodgers.ts in src/render. */
  look: number
  /** Where they are from when on, in minutes after midnight. While they can't work they only sit. */
  routine: Routine
  /** Where they stand at work, or null as long as there is no such place in the inn. */
  worksAt: (world: World, config: Config) => Place | null
  canWork: (state: WholeState, config: Config) => boolean
  /** What they say to each player first, once, */
  thanks: LineId
  /** then what they know of the town, until somebody has heard it, */
  tells: LineId
  /** and then as they do. */
  says: (town: Town, does: "work" | "rest" | "cannot") => LineId
}>

export const RESIDENTS: Readonly<Record<RescuedId, Who>> = {
  armorer: {
    look: 18,
    routine: [
      { from: 0, at: "work" },
      { from: 12 * 60, at: "seat" },
      { from: 13 * 60, at: "work" },
      { from: 18 * 60, at: "seat" },
    ],
    // He works in his own room, so not before he has one.
    worksAt: () => null,
    canWork: () => false,
    ...{ thanks: "armorerThanks", tells: "armorerTells" },
    says(_, does) {
      if (does === "cannot") return "armorerHasNoRoom"
      return does === "work" ? "armorerWorks" : "armorerRests"
    },
  },
  baker: {
    look: 17,
    routine: [
      { from: 0, at: "work" },
      { from: 10 * 60 + 30, at: "seat" },
      { from: 12 * 60, at: "work" },
      { from: 16 * 60, at: "seat" },
      { from: 17 * 60 + 45, at: "work" },
      { from: 19 * 60 + 15, at: "seat" },
      { from: 23 * 60, at: "work" },
    ],
    worksAt: bakesAt,
    canWork: isKitchenOpen,
    ...{ thanks: "bakerThanks", tells: "bakerTells" },
    says(town, does) {
      if (does === "cannot") return "bakerHasNoOven"
      if (does === "rest") return "bakerRests"
      const hasBread =
        (town.bread?.loaves ?? 0) > 0 || innHas(town, "flour") > 0
      return hasBread ? "bakerBakes" : "bakerHasNoFlour"
    },
  },
}

/** Somebody who has just come home, on that day, as the inn counts them. */
export const newResident = (since: number, place: Place): Resident => ({
  ...{ since, place, thanked: [] },
})

/** Whether somebody of this name is one who lives here, and nobody who only stays. */
export const isResident = (who: string): who is RescuedId =>
  Object.hasOwn(RESIDENTS, who)

/** All who live here by now. */
export const residentsIn = ({
  residents,
}: Pick<Town, "residents">): readonly (readonly [RescuedId, Resident])[] =>
  RESCUED.flatMap((who) => {
    const one = residents[who]
    return one ? [[who, one] as const] : []
  })

/** Who is out there to be found next, if anybody is left. */
export const nextToFind = ({
  residents,
}: Pick<Town, "residents">): RescuedId | undefined =>
  RESCUED.find((who) => !residents[who])

export const withResident = (
  town: Town,
  who: RescuedId,
  is: Resident,
): Town => ({ ...town, residents: { ...town.residents, [who]: is } })

/** The seats of those who live here, or are held, as nobody else is to sit down there. */
export const keptSeatsOf = (
  town: Town | undefined,
  guests: WholeState["guests"] = [],
): Pick<Seated, "keptSeats"> => {
  if (!town) return {}
  const held = heldIn(town)
  const seats = [
    ...residentsIn(town).map(([, { seat }]) => seat),
    ...guests.map(({ id, seat }) => (held.includes(id) ? seat : undefined)),
  ].filter((seat) => seat !== undefined)
  return seats.length === 0 ? {} : { keptSeats: seats }
}

/** A free seat in the lobby, by chance. */
export const freeSeat = (
  world: World,
  state: WholeState,
  what: string,
): Seat | null => {
  const taken = takenSeats({ ...state, ...keptSeatsOf(state.town) })
  const free = lobbySeats(world).filter(({ id }) => !taken.has(id))
  const day = Math.floor(state.step / 18000)
  return free.length > 0
    ? free[chance(state.town?.seed ?? 0, what, day, free.length)]
    : null
}

const without = ({ seat: _, ...rest }: Resident): Resident => {
  void _
  return rest
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state with one of them a step further through their day. By night they are where they are to be at once. */
const stepOne = (
  world: World,
  state: WholeState,
  who: RescuedId,
  isFast: boolean,
  config: Config,
): WholeState => {
  const town = state.town!
  const one = town.residents[who]!
  const { routine, ...is } = RESIDENTS[who]
  const minute = minutesIntoDay(timeOf(state, config), config) % 1440
  const work = is.worksAt(world, config)
  const canWork = work !== null && is.canWork(state, config)
  const { at } = canWork
    ? (routine.findLast(({ from }) => minute >= from) ?? routine[0])
    : { at: "seat" as const }
  const seat = seatWith(world, one.seat)
  const next = (more: Resident, doors = state.doors): WholeState => ({
    ...{ ...state, doors, town: withResident(town, who, more) },
  })
  if (isFast && canWork) {
    const { through: _, ...rested } = without(one)
    void _
    return next({ ...rested, place: work })
  }
  const isDown = seat && isAt(one.place, seat.down)
  if (at === "seat" && isDown) return state
  if (at === "work" && seat)
    return next({ ...without(one), ...(isDown && { place: seat.beside }) })
  if (at === "seat" && !seat) {
    const free = freeSeat(world, state, `${who} ${routine.length} ${minute}`)
    if (free) return next({ ...one, seat: free.id })
  }
  const goal = at === "seat" && seat ? seat.beside : work
  // There is neither a seat for them nor anything to do.
  if (!goal) return state
  if (isAt(one.place, goal) && !one.through)
    return at === "seat" && seat ? next({ ...one, place: seat.down }) : state
  const { through: _, ...standing } = one
  void _
  const { place, through, doors } = walkToGoal(
    ...([world, state, one, goal, config] as const),
  )
  return next({ ...standing, place, ...(through && { through }) }, doors)
}

/** The state with all of them a step further through their days. */
export const stepResidents = (
  world: World,
  state: WholeState,
  isFast: boolean,
  config: Config,
): WholeState => {
  // Who is talked to stays for it.
  const talks = Object.values(state.town!.talks).map(({ who }) => who)
  return residentsIn(state.town!).reduce(
    (now, [who]) =>
      talks.includes(who) ? now : stepOne(world, now, who, isFast, config),
    state,
  )
}

/** One of them as a guest, as they are drawn. */
const asGuest = (
  world: World,
  who: RescuedId,
  { place, through, seat }: Resident,
): Guest => {
  const has = seatWith(world, seat)
  const isDown = has !== undefined && isAt(place, has.down)
  return {
    ...{ ...AS_GUEST, id: who, room: null, look: RESIDENTS[who].look, place },
    plan: "leave",
    tired: { ...AS_GUEST.tired, isFalling: false },
    ...(through && { through }),
    ...(isDown && { plan: "sit", doing: "sitting", seat: has.id }),
  }
}

const known = new WeakMap<Town, Readonly<{ of: WholeState; is: WholeState }>>()

/** A state with those who live here among the guests, and whom the day brought, as they are drawn. */
export const withHousemates = (world: World, state: WholeState): WholeState => {
  const { town } = state
  if (!town) return state
  const more = [
    ...residentsIn(town).map(([who, one]) => asGuest(world, who, one)),
    ...(town.events ? walkersOf(town.events) : []),
  ].filter(({ id }) => state.guests.every((guest) => guest.id !== id))
  if (more.length === 0) return state
  const before = known.get(town)
  if (before?.of === state) return before.is
  const is = { ...state, guests: [...state.guests, ...more] }
  known.set(town, { of: state, is })
  return is
}
