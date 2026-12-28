import { airIs } from "./air"
import { MINUTES_PER_DAY, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { wayToBed, wayToDesk } from "@/src/sim/beds"
import type { Config } from "@/src/sim/config"
import type { LivingIn } from "@/src/sim/livingIn"
import { isPowerOut } from "@/src/sim/power"
import { isProject } from "@/src/sim/projects"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { seatWith, takenSeats, type Seat, type Seated } from "@/src/sim/seats"
import type { Guest } from "@/src/sim/state"
import { walkToGoal } from "@/src/sim/strolling"
import { AS_GUEST } from "@/src/sim/townSeen"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { DAY } from "@/src/outside/town/sim/hours"
import { MADE_BY_ARMORER, type WareId } from "@/src/outside/town/sim/gives"
import type { LineId } from "@/src/outside/town/sim/lines"
import { RESCUED, type RescuedId } from "@/src/outside/town/sim/place"
import { TOWN_CONFIG } from "./config"
import { walkersOf } from "./events/people"
import { heldIn } from "./held"
import { chefAt } from "./chefsBreakfast"
import { bakesAt, lobbySeats } from "./places"
import { innHas } from "./storeroom"
import { choreIn, isChoreDone } from "./wingRooms"
import type { Resident, Town, WholeState } from "./state"

/*
 * Those who were brought home, and live at the inn from then on. All rules are for whoever it
 * is: what is different of each is in `RESIDENTS`, and there only.
 */

type Whereabouts = "work" | "seat" | "bed"
type Routine = readonly Readonly<{ from: number; at: Whereabouts }>[]

/** What somebody can't do without who is to work. */
export type Lack = "room" | "food" | "water" | "light" | "air"
/** What they are asked about by whoever comes by. */
type Does = "work" | "rest" | "cannot" | "getsRoom" | Lack

/** Where somebody stands for something, and where they then sit or lie, if they do. */
type Spot = Readonly<{ beside: Place; down?: Place }>

/** What there is of one of them besides what they look like: see `LOOKS` in ../render. */
export type Who = Readonly<{
  /** Which of all looks they have, counted from 1 as all are: see lodgers.ts in src/render. */
  look: number
  /**
   * Where they are from when on, in minutes after midnight. While they can't work they only sit,
   * and so they do at night without a bed.
   */
  routine: Routine
  /**
   * Where they are at work, or null as long as there is no such place in the inn. It is missing for
   * its staff, whom the inn has at work by its own rules: see livingIn.ts in src/sim.
   */
  worksAt?: (
    world: World,
    config: Config,
    room: string,
    state: WholeState,
  ) => Spot | null
  /** Where the inn has one of its staff at work, while it does. */
  hereIn?: (
    state: WholeState,
  ) => Pick<Resident, "place" | "through"> | undefined
  canWork: (state: WholeState, config: Config) => boolean
  /** What they say to each player first, once, */
  thanks: LineId
  /** then what they know of the town, until somebody has heard it, */
  tells: LineId
  /** and then as they do. */
  says: Readonly<Record<Does, LineId>>
  /** What they do for each player while they can work, from when until when. */
  serves?: Readonly<{
    from: number
    until: number
    /** A blue heart for whoever has none yet, with these words, */
    gives: LineId
    /** and one that is broken mended, with these. */
    mends: LineId
    /** What they make at their work, one after the other. */
    makes: readonly WareId[]
  }>
  /** That at work goes by what there is for it. */
  saysAtWork?: (town: Town) => LineId
}>

export const RESIDENTS: Readonly<Record<RescuedId, Who>> = {
  armorer: {
    look: 18,
    routine: [
      { from: 0, at: "bed" },
      { from: 7 * 60 + 15, at: "work" },
      { from: 12 * 60, at: "seat" },
      { from: 13 * 60, at: "work" },
      { from: 18 * 60, at: "seat" },
      { from: 22 * 60, at: "bed" },
    ],
    // At the desk of his own room
    worksAt: (world, _, room) => wayToDesk(world, room),
    canWork: () => true,
    serves: {
      ...{ from: 7 * 60 + 15, until: DAY.evening },
      ...{ gives: "armorerPlate", mends: "armorerMends" },
      makes: MADE_BY_ARMORER,
    },
    ...{ thanks: "armorerThanks", tells: "armorerTells" },
    says: {
      ...{ work: "armorerWorks", rest: "armorerRests" },
      ...{ cannot: "armorerRests", getsRoom: "armorerGetsRoom" },
      ...{ room: "armorerHasNoRoom", light: "armorerInDark" },
      air: "armorerInBadAir",
      ...{ food: "armorerIsHungry", water: "armorerIsThirsty" },
    },
  },
  baker: {
    look: 17,
    routine: [
      { from: 0, at: "bed" },
      { from: 4 * 60, at: "work" },
      { from: 10 * 60 + 30, at: "seat" },
      { from: 12 * 60, at: "work" },
      { from: 16 * 60, at: "seat" },
      { from: 17 * 60 + 45, at: "work" },
      { from: 19 * 60 + 15, at: "seat" },
      { from: 21 * 60, at: "bed" },
    ],
    worksAt(world, config) {
      const beside = bakesAt(world, config)
      return beside && { beside }
    },
    canWork: isKitchenOpen,
    ...{ thanks: "bakerThanks", tells: "bakerTells" },
    says: {
      ...{ work: "bakerBakes", rest: "bakerRests" },
      ...{ cannot: "bakerHasNoOven", getsRoom: "bakerGetsRoom" },
      ...{ room: "bakerHasNoRoom", light: "bakerInDark" },
      air: "bakerInBadAir",
      ...{ food: "bakerIsHungry", water: "bakerIsThirsty" },
    },
    saysAtWork: (town) =>
      (town.bread?.loaves ?? 0) > 0 || innHas(town, "flour") > 0
        ? "bakerBakes"
        : "bakerHasNoFlour",
  },
  sally: {
    look: 19,
    // As late as she comes, and as early as she goes, where she is hired
    routine: [
      { from: 0, at: "bed" },
      { from: 8 * 60, at: "seat" },
      { from: 10 * 60, at: "work" },
      { from: 14 * 60 + 30, at: "seat" },
      { from: 21 * 60 + 30, at: "bed" },
    ],
    hereIn: ({ maid }) => maid.here,
    canWork: () => true,
    ...{ thanks: "sallyThanks", tells: "sallyTells" },
    says: {
      ...{ work: "sallyWorks", rest: "sallyRests" },
      ...{ cannot: "sallyRests", getsRoom: "sallyGetsRoom" },
      ...{ room: "sallyHasNoRoom", light: "sallyInDark" },
      air: "sallyInBadAir",
      ...{ food: "sallyIsHungry", water: "sallyIsThirsty" },
    },
  },
  lyle: {
    look: 20,
    // As early as he comes where he is hired, and as he goes there: but he is in time.
    routine: [
      { from: 0, at: "bed" },
      { from: 7 * 60 + 30, at: "seat" },
      { from: 8 * 60, at: "work" },
      { from: 17 * 60, at: "seat" },
      { from: 22 * 60 + 30, at: "bed" },
    ],
    hereIn: ({ handyman }) => handyman?.here,
    canWork: () => true,
    ...{ thanks: "lyleThanks", tells: "lyleTells" },
    says: {
      ...{ work: "lyleWorks", rest: "lyleRests" },
      ...{ cannot: "lyleRests", getsRoom: "lyleGetsRoom" },
      ...{ room: "lyleHasNoRoom", light: "lyleInDark" },
      air: "lyleInBadAir",
      ...{ food: "lyleIsHungry", water: "lyleIsThirsty" },
    },
  },
  auguste: {
    look: 21,
    routine: [
      { from: 0, at: "bed" },
      // As early as he comes where he is hired
      { from: 5 * 60 + 40, at: "work" },
      { from: 12 * 60, at: "seat" },
      // For dinner
      { from: 17 * 60, at: "work" },
      { from: 19 * 60 + 30, at: "seat" },
      { from: 21 * 60 + 15, at: "bed" },
    ],
    worksAt(world, config, _, state) {
      const beside = chefAt(world, state, config)
      return beside && { beside }
    },
    canWork: isKitchenOpen,
    ...{ thanks: "augusteThanks", tells: "augusteTells" },
    says: {
      ...{ work: "augusteWorks", rest: "augusteRests" },
      ...{ cannot: "augusteCannot", getsRoom: "augusteGetsRoom" },
      ...{ room: "augusteHasNoRoom", light: "augusteInDark" },
      air: "augusteInBadAir",
      ...{ food: "augusteIsHungry", water: "augusteIsThirsty" },
    },
  },
  ramona: {
    look: 22,
    // As she comes and goes where she is hired
    routine: [
      { from: 0, at: "bed" },
      { from: 7 * 60, at: "seat" },
      { from: 9 * 60, at: "work" },
      { from: 17 * 60, at: "seat" },
      { from: 21 * 60 + 45, at: "bed" },
    ],
    hereIn: ({ cleaners }) => cleaners?.ramona?.here,
    // There has to be a wing for her to clean.
    canWork: (state) =>
      Object.entries(state.wings ?? {}).some(
        // One that is won back by hand has no light at first.
        ([id, { isOpen }]) => isOpen && !isProject(state, id),
      ),
    ...{ thanks: "ramonaThanks", tells: "ramonaTells" },
    says: {
      ...{ work: "ramonaWorks", rest: "ramonaRests" },
      ...{ cannot: "ramonaCannot", getsRoom: "ramonaGetsRoom" },
      ...{ room: "ramonaHasNoRoom", light: "ramonaInDark" },
      air: "ramonaInBadAir",
      ...{ food: "ramonaIsHungry", water: "ramonaIsThirsty" },
    },
  },
}

/** The room that is theirs, by its name. */
export const roomOf = (
  { livedIn = {} }: Pick<WholeState, "livedIn">,
  who: RescuedId,
): string | undefined =>
  Object.keys(livedIn).find((room) => livedIn[room] === who)

/** What one of them lacks to work, if anything. */
export const lackOf = (state: WholeState, who: RescuedId): Lack | null =>
  roomOf(state, who) === undefined
    ? "room"
    : state.town?.residents[who]?.hungry
      ? "food"
      : state.town?.residents[who]?.thirsty
        ? "water"
        : isPowerOut(state)
          ? "light"
          : airIs(state) !== "good"
            ? "air"
            : null

/** Whether one of them who lives here is up to their work. */
export const isAtIt = (
  state: WholeState,
  who: RescuedId,
  config: Config,
): boolean =>
  state.town?.residents[who] !== undefined &&
  // Nobody is up while the inn airs: see noAir.ts.
  state.town.airing === undefined &&
  lackOf(state, who) === null &&
  RESIDENTS[who].canWork(state, config)

/** What one of them does for players now, if anything. */
export const servesNow = (
  state: WholeState,
  who: RescuedId,
  config: Config,
): Who["serves"] | null => {
  const { serves } = RESIDENTS[who]
  if (!serves || !isAtIt(state, who, config)) return null
  const minute = minutesIntoDay(timeOf(state, config), config)
  return minute >= serves.from && minute < serves.until ? serves : null
}

/** Whether one of them who can work is where they do. */
export const isAtWork = (
  world: World,
  state: WholeState,
  who: RescuedId,
  config: Config,
): boolean => {
  const { place } = state.town!.residents[who]!
  const { worksAt, hereIn } = RESIDENTS[who]
  if (hereIn) return hereIn(state) !== undefined
  // After their hours they are only near it.
  if (worksUntil(state, who, config) === null) return false
  const work = worksAt?.(world, config, roomOf(state, who)!, state) ?? null
  return (
    work !== null && findRoom(world, place) === findRoom(world, work.beside)
  )
}

/** What one of them says who has nothing new to tell. */
export const asTheyDo = (
  world: World,
  state: WholeState,
  who: RescuedId,
  config: Config,
): LineId => {
  const { says, saysAtWork, canWork } = RESIDENTS[who]
  const lack = lackOf(state, who)
  if (lack) return says[lack]
  if (!canWork(state, config)) return says.cannot
  if (!isAtWork(world, state, who, config)) return says.rest
  return saysAtWork?.(state.town!) ?? says.work
}

/** The state with somebody in the room for good whose key a player has brought them. */
export const withRoomFor = (
  state: WholeState,
  who: RescuedId,
  room: string,
): WholeState => ({
  ...state,
  livedIn: { ...state.livedIn, [room]: who },
  keys: { ...state.keys, [room]: { kind: "guest", id: who } },
})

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
    town.events?.halloway?.seat,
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

/** Everywhere that one of them sits or lies down, for them to get up from it. */
const spotsOf = (
  world: World,
  state: WholeState,
  who: RescuedId,
  config: Config,
): readonly (Spot & Readonly<{ doing: Guest["doing"] }>)[] => {
  const { place, seat } = state.town!.residents[who]!
  const room = roomOf(state, who)
  const has = seatWith(world, seat)
  const bed = room && wayToBed(world, state.doors, room, place, config)
  const desk = room && wayToDesk(world, room)
  return [
    ...(has ? [{ ...has, doing: "sitting" as const }] : []),
    ...(bed ? [{ ...bed, doing: "sleeping" as const }] : []),
    ...(desk ? [{ ...desk, doing: "working" as const }] : []),
  ]
}

/** What one of them is at who isn't on their feet, and where. */
export const downAt = (
  world: World,
  state: WholeState,
  who: RescuedId,
  config: Config,
) => {
  const { place } = state.town!.residents[who]!
  return spotsOf(world, state, who, config).find(({ down }) =>
    isAt(place, down!),
  )
}

export const sleeps = (...of: Parameters<typeof downAt>): boolean =>
  downAt(...of)?.doing === "sleeping"

/** Until when on this day one of the staff works by the clock, who are at it, or null if they aren't to begin. */
const worksUntil = (
  state: WholeState,
  who: RescuedId,
  config: Config,
): number | null => {
  const { routine, hereIn } = RESIDENTS[who]
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const midnight = now - minute
  const i = routine.findLastIndex(({ from }) => minute >= from)
  if (routine[i]?.at === "work")
    return midnight + (routine[i + 1]?.from ?? MINUTES_PER_DAY)
  // Who is still at something then only finishes that.
  return hereIn?.(state) ? Math.floor(now) : null
}

/**
 * Who of the staff works, as the inn is told of them for a step: only who can, as anybody who lives
 * here, and by their own hours.
 */
export const staffAtInn = (
  world: World,
  state: WholeState,
  config: Config,
): LivingIn => {
  const { town } = state
  if (!town) return {}
  const talks = Object.values(town.talks).map(({ who }) => who)
  const all = residentsIn(town).flatMap(([who, one]) => {
    if (!RESIDENTS[who].hereIn || !isAtIt(state, who, config)) return []
    const until = worksUntil(state, who, config)
    if (until === null) return []
    const place = downAt(world, state, who, config)?.beside ?? one.place
    const { through } = one
    const waits = talks.includes(who)
    return [
      [
        who,
        { place, until, ...(through && { through }), ...(waits && { waits }) },
      ] as const,
    ]
  })
  return all.length === 0
    ? {}
    : { atInn: Object.fromEntries(all) as LivingIn["atInn"] }
}

/** The state with one of them a step further through their day. While hours go by at once they are where they are to be at once. */
const stepOne = (
  world: World,
  state: WholeState,
  who: RescuedId,
  isFast: boolean,
  config: Config,
): WholeState => {
  const town = state.town!
  const one = town.residents[who]!
  const { routine, worksAt, hereIn } = RESIDENTS[who]
  const minute = minutesIntoDay(timeOf(state, config), config) % 1440
  const room = roomOf(state, who)
  const due = routine.findLast(({ from }) => minute >= from) ?? routine[0]
  const at = town.airing === undefined ? due.at : "bed"
  const next = (more: Resident, doors = state.doors): WholeState => ({
    ...{ ...state, doors, town: withResident(town, who, more) },
  })
  // One of the staff at work is where the inn has them.
  const here = hereIn?.(state)
  if (here) {
    const { seat: _, through: __, ...rest } = one
    void [_, __]
    const { place, through } = here
    return next({ ...rest, place, ...(through && { through }) })
  }
  const work =
    room !== undefined && at === "work" && isAtIt(state, who, config)
      ? (worksAt?.(world, config, room, state) ?? null)
      : null
  // What others wait for comes first, but at work in their own room they can as well put that in order.
  const isNeeded = work !== null && findRoom(world, work.beside) !== room
  const chore =
    room !== undefined &&
    at !== "bed" &&
    !isNeeded &&
    lackOf(state, who) === null
      ? choreIn(world, state, room, config)
      : undefined
  const elsewhere = chore
    ? { beside: chore.from }
    : room === undefined || at === "seat"
      ? null
      : at === "bed"
        ? wayToBed(world, state.doors, room, one.place, config)
        : work
  const seat = seatWith(world, one.seat)
  const isOffFeetIn = downAt(world, state, who, config)
  if (!elsewhere && !seat) {
    const free = freeSeat(world, state, `${who} ${routine.length} ${minute}`)
    // There is neither a seat for them nor anything to do.
    return free ? next({ ...one, seat: free.id }) : state
  }
  const goal: Spot = elsewhere ?? seat!
  const to = goal.down ?? goal.beside
  const rested = elsewhere && seat ? without(one) : one
  const { through, ...standing } = rested
  if (isAt(one.place, to) && !through) {
    if (chore && (isFast || isChoreDone(state))) return chore.done(next(rested))
    return rested === one ? state : next(rested)
  }
  if (isFast) return next({ ...standing, place: to })
  if (isOffFeetIn) return next({ ...standing, place: isOffFeetIn.beside })
  if (isAt(one.place, goal.beside) && !through)
    return next({ ...standing, place: to })
  const walked = walkToGoal(
    ...([world, state, rested, goal.beside, config] as const),
  )
  return next(
    {
      ...{ ...standing, place: walked.place },
      ...(walked.through && { through: walked.through }),
    },
    walked.doors,
  )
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
const asGuest = (world: World, state: WholeState, who: RescuedId): Guest => {
  const { place, through, seat } = state.town!.residents[who]!
  const doing = downAt(world, state, who, TOWN_CONFIG)?.doing
  return {
    ...{ ...AS_GUEST, id: who, room: roomOf(state, who) ?? null, place },
    ...{ look: RESIDENTS[who].look, plan: "leave" },
    tired: { ...AS_GUEST.tired, isFalling: false },
    ...(through && { through }),
    ...(doing && { plan: doing === "sitting" ? "sit" : "stay", doing }),
    ...(doing === "sitting" && { seat }),
  }
}

const known = new WeakMap<Town, Readonly<{ of: WholeState; is: WholeState }>>()

/** A state with those who live here among the guests, and whom the day brought, as they are drawn. */
export const withHousemates = (world: World, state: WholeState): WholeState => {
  const { town } = state
  if (!town) return state
  const more = [
    // The inn draws its staff itself while they work.
    ...residentsIn(town)
      .filter(([who]) => !RESIDENTS[who].hereIn?.(state))
      .map(([who]) => asGuest(world, state, who)),
    ...(town.events ? walkersOf(town.events) : []),
  ].filter(({ id }) => state.guests.every((guest) => guest.id !== id))
  if (more.length === 0) return state
  const before = known.get(town)
  if (before?.of === state) return before.is
  const is = { ...state, guests: [...state.guests, ...more] }
  known.set(town, { of: state, is })
  return is
}
