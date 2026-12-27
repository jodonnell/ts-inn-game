import { isBooked } from "./booked"
import {
  MINUTES_PER_DAY,
  dayOf,
  minutesAt,
  playStepAt,
  timeAfter,
} from "./clock"
import { settleCravings } from "./coffee"
import {
  CONFIG,
  type Config,
  type NamedId,
  type PersonalityId,
  type PurposeId,
  type TimeRange,
} from "./config"
import { arrivingLuggage } from "./luggage"
import { ratesIn, traitsFor } from "./meters"
import { comingIn } from "./mud"
import { roomsToGiveIn, type Givable } from "./openRooms"
import { isTimeToCome } from "./pace"
import { settleWork } from "./purposes"
import { numberIn, seedRandom } from "@/src/shared/sim/random"
import { isKept } from "./reserved"
import { settleRestless } from "./restless"
import { AS_REVIEWER } from "./reviewer"
import type { Arrivals, Bookings, GameState, Guest, Troubles } from "./state"
import { insideFrontDoor } from "./ways"
import { hasUpgrade } from "./upgrades"
import { drawWhoComesIn } from "./vacancy"
import type { Place, World } from "./world"

/*
 * New guests come in from the street while play goes on, and ask for a room at the
 * desk, as the walk-in of the opening does. When each comes is drawn as the game
 * starts for the first day, and for every other as it begins: one for each room that can
 * be given and is free by its evening, and at times one more. What they are like is drawn
 * as they come. A room that somebody has booked for that day isn't for them, and who has
 * comes besides them: see bookings.ts. A room that is reserved on that day is for none of them, and who comes for
 * it comes besides: see reservation.ts. While the sign out front is off, nearly all who
 * are due go by instead: see vacancy.ts.
 */

/** Somebody who hopes for a room, before anything has come of it. */
export const HOPEFUL = {
  ...{ room: null, asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: null, unanswered: 0 },
} satisfies Partial<Guest>

/** The id of a new guest, by how many had come once they did. */
export const newGuestId = (came: number) => `guest-${came}`

type Coming = Readonly<{ comes: TimeRange; apart: number }>

/** How long there is at least between so many: less if there wouldn't be time for them all. */
export const leastApart = (count: number, { comes, apart }: Coming): number => {
  const lasts = comes.to - comes.from
  return (count - 1) * apart < lasts ? apart : Math.floor(lasts / count)
}

/** When so many come on a day, in order, each at least so long after the one before. */
export const drawTimes = (
  day: number,
  count: number,
  coming: Coming,
  drawnBefore: number,
): Readonly<{ due: readonly number[]; random: number }> => {
  let random = drawnBefore
  const { comes } = coming
  const gap = leastApart(count, coming)
  // As if none had to be apart, and then each as much later as makes them so
  const left = { ...comes, to: comes.to - (count - 1) * gap }
  const due = Array.from({ length: count }, () => {
    const drawn = numberIn(left, random)
    random = drawn.random
    return day * MINUTES_PER_DAY + drawn.value
  })
    .toSorted((one, other) => one - other)
    .map((time, before) => time + before * gap)
  return { due, random }
}

/** Who is to come in a new game. Nobody is without a front door to come in by. */
export const arrivalsFor = (
  world: World,
  seed: number,
  { arrivals }: Config = CONFIG,
): Arrivals => {
  if (!insideFrontDoor(world)) return { day: 0, came: 0, due: [] }
  // Another seed than the phone's, so that neither goes by the other
  const random = seedRandom(seed ^ 0x5eed)
  const { due } = drawTimes(0, arrivals.onFirst, arrivals, random)
  return { day: 0, came: 0, due }
}

type Around = Pick<
  GameState,
  | "power"
  | ("step" | "playFrom" | "guests" | "arrivals" | "innOwns" | "random")
  | ("stormIn" | "troubles")
  | ("luggage" | "bookings" | "troubles" | "noVacancy" | "phone")
> &
  Givable

/** The rooms that can be given to somebody new on a day, by its evening. */
export const roomsFreeOn = (
  world: World,
  state: Givable & Pick<GameState, "guests" | "troubles" | "bookings">,
  day: number,
  config: Config,
): readonly string[] =>
  roomsToGiveIn(world, state, config).filter(
    (room) =>
      !isKept(state, room) &&
      !isBooked(state, room) &&
      !state.guests.some(
        (guest) => guest.room === room && guest.checksOut > day,
      ),
  )

/** The event of a later day that brings one of them early: see laterEvents.ts. */
export const EARLY_GUEST = "early-guest"

/** Who is to come on a day after the first, drawn once, as it begins. */
const planDay = (
  world: World,
  state: Around,
  now: number,
  config: Config,
): Pick<GameState, "arrivals" | "random"> => {
  const { step, arrivals, random } = state
  const day = dayOf(now, config)
  if (day <= arrivals.day || !insideFrontDoor(world))
    return { arrivals, random }
  const { later } = config.arrivals
  const then = { ...state, step: step + 1 }
  const free = roomsFreeOn(world, then, day, config).length
  const isEarlyDue = state.troubles.due.some(({ id }) => id === EARLY_GUEST)
  // Who comes in far too early is after one of them too: see earlyGuest.ts.
  const early = isEarlyDue && free > 0 ? 1 : 0
  const extra = numberIn(later.extra, random)
  const count = free - early + extra.value
  const drawn = drawTimes(day, count, later, extra.random)
  return {
    arrivals: { ...arrivals, day, due: drawn.due },
    random: drawn.random,
  }
}

/**
 * The look for somebody new: one that nobody there has, if there is any, and at first
 * none that those had who slept there as the game started. That of the walk-in of the
 * opening, the first, is theirs alone.
 */
const lookFor = (
  guests: readonly Guest[],
  came: number,
  { arrivals: { looks, fresh } }: Config,
): number => {
  const others = looks - 1
  const inTurn = Array.from(
    { length: others },
    (_, turn) => 1 + ((others - fresh + came - 1 + turn) % others),
  )
  const isFree = (each: number) => !guests.some(({ look }) => look === each)
  return inTurn.find(isFree) ?? inTurn[0]
}

/** Whether who comes in next is to give her belongings away in the evening. */
const isPriscillaToCome = (
  { guests, troubles }: Pick<GameState, "guests" | "troubles">,
  now: number,
  today: number,
  { keepsakes }: Config,
): boolean =>
  troubles.day === today &&
  troubles.due.some(({ id, at }) => id === "priscilla" && now < at) &&
  !guests.some(({ look }) => look === keepsakes.look)

/** What none of the others who came in like this has, or all if there is nothing left. */
const unlike = <T>(all: readonly T[], others: readonly T[]): readonly T[] => {
  const left = all.filter((each) => !others.includes(each))
  return left.length > 0 ? left : all
}

/** The state with somebody who has a story of their own as the next to come in that day. */
export const expectNamed = (state: GameState, who: NamedId): GameState => {
  const { guests, troubles } = state
  const { named = [] } = troubles
  if (guests.some((guest) => guest.named === who) || named.includes(who))
    return state
  return { ...state, troubles: { ...troubles, named: [...named, who] } }
}

/** Who the next to come in is, if it is one of those. */
const namedNext = (
  { troubles, guests }: Around,
  today: number,
): NamedId | undefined =>
  troubles.day === today
    ? troubles.named?.find((who) => !guests.some(({ named }) => named === who))
    : undefined

/** What goes wrong that day once this guest has come, as nobody comes twice. */
const withoutNamed = (
  { named = [], ...others }: Troubles,
  who: NamedId | undefined,
): Troubles => {
  const left = named.filter((each) => each !== who)
  return left.length > 0 ? { ...others, named: left } : others
}

/**
 * Somebody who comes in now, with all drawn that they are like: another personality
 * and another reason than others who came in during play and are still there. Who has
 * booked a room stays for as long as they said. Who has a name is as that one always is:
 * see named.ts.
 */
export const newcomer = (
  place: Place,
  state: Around,
  config: Config,
  booked?: NonNullable<Bookings["kept"]>["who"],
): Readonly<{ guest: Guest; random: number }> => {
  const { step, playFrom, guests, arrivals, innOwns, stormIn } = state
  const { random: drawnBefore } = state
  const { tired, later } = config.arrivals
  const playStep = playStepAt({ step: step + 1, playFrom })
  const now = minutesAt(playStep, config)
  const [at, today] = [Math.floor(now), dayOf(now, config)]
  const { nights } = today > 0 ? later : config.arrivals
  const came = arrivals.came + 1
  let random = drawnBefore
  const draw = (range: TimeRange) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const pick = <T>(all: readonly T[]) => all[draw({ from: 0, to: all.length })]
  // Who has phoned is who they said they are.
  const named = booked ? undefined : namedNext(state, today)
  const known = named && config.named[named]
  const others = guests.filter(
    ({ cameLater, shelters }) => cameLater && !shelters,
  )
  const {
    nights: books,
    nature = {},
    fillsUp,
  } = booked ? config.bookings.callers[booked] : {}
  const drawnPersonality = pick(
    unlike(
      Object.keys(config.personalities) as PersonalityId[],
      others.map((each) => each.personality),
    ),
  )
  const personality =
    known?.personality ?? nature.personality ?? drawnPersonality
  const { traits, random: afterTrait } = traitsFor(1, random, config)
  random = afterTrait
  const drawnPurpose = pick(
    unlike(
      Object.keys(config.purposes) as PurposeId[],
      others.map((each) => each.purpose),
    ),
  )
  // All is drawn for each, so that the rest is the same whoever comes.
  const purpose = known?.purpose ?? nature.purpose ?? drawnPurpose
  const trait = known?.trait ?? nature.trait ?? traits[0]
  const { rates, random: afterRates } = ratesIn(config.traits[trait], random)
  random = afterRates
  const drawnNights = draw(nights)
  const isReviewer = arrivals.reviewer && !named && !booked
  const isPriscilla =
    !(named || booked || isReviewer) &&
    isPriscillaToCome(state, now, today, config)
  // For what they write to be in the next day's report
  const planned =
    today + (isReviewer ? 1 : (known?.nights ?? books ?? drawnNights))
  // She wants to be there in the morning: see priscilla.ts.
  const checksOut = isPriscilla ? Math.max(planned, today + 2) : planned
  const guest: Guest = {
    ...HOPEFUL,
    id: newGuestId(came),
    cameLater: true,
    ...(booked && { booked }),
    ...(named && { named }),
    look: isPriscilla
      ? config.keepsakes.look
      : (known?.look ?? lookFor(guests, came, config)),
    ...{ personality, trait },
    ...(isReviewer && AS_REVIEWER),
    // Nothing takes her out in the evening.
    purpose: isPriscilla ? "rest" : purpose,
    ...{ cameOn: today, checksOut },
    alarm: checksOut * MINUTES_PER_DAY + draw(config.wakeToCheckOut),
    tired: { level: draw(tired), at, isFalling: false, ...rates },
    // At a rate of their own, which is drawn below
    restless: { level: 0, at, rises: 0 },
    ...{ place, plan: "comeIn" },
    ...(hasUpgrade(state, "deskCookies") && { cookies: true }),
  }
  const outside = comingIn(
    ...([{ innOwns, stormIn }, guest, playStep, config, random] as const),
  )
  const settled = settleWork([outside.guest], outside.random, config)
  const thirsty = settleCravings(settled.guests, settled.random, config, at)
  const { full, rises } = config.coffee
  const craving = { level: full, at, rises: rises.to - 1 }
  const ready = fillsUp
    ? thirsty.guests.map((each) => ({ ...each, craving }))
    : thirsty.guests
  const all = settleRestless(ready, thirsty.random, config)
  return { guest: all.guests[0], random: all.random }
}

/** All luggage, with that of somebody new, if guests have any by now. */
export const withLuggageOf = (
  world: World,
  { luggage, random }: Pick<GameState, "luggage" | "random">,
  { id, cameOn }: Guest,
  config: Config,
): GameState["luggage"] =>
  world.luggage !== undefined && cameOn >= config.luggage.fromDay
    ? { ...luggage, ...arrivingLuggage(id, random, config) }
    : luggage

/** The guests after a step, with who comes in it at the end of the street. */
export const stepArrivals = (
  world: World,
  state: Around,
  config: Config,
): Pick<
  GameState,
  "guests" | "arrivals" | "random" | "luggage" | "troubles"
> => {
  const { step, playFrom, guests, luggage, troubles } = state
  const now = timeAfter({ step, playFrom }, config)
  const planned = planDay(world, state, now, config)
  const { arrivals } = planned
  const [next, ...due] = arrivals.due
  const { fromDay } = config.pace
  const isPaced = dayOf(now, config) >= fromDay
  const isTime =
    next !== undefined &&
    (isPaced ? isTimeToCome(state, next, config) : now >= next)
  if (!isTime || !world.wayOut) return { guests, luggage, troubles, ...planned }
  const { noVacancy, power } = state
  const who = drawWhoComesIn(
    { noVacancy, power, random: planned.random },
    config,
  )
  const by = { ...state, ...planned, random: who.random }
  if (!who.comesIn)
    return stepArrivals(
      world,
      { ...by, arrivals: { ...arrivals, due } },
      config,
    )
  const { guest: comes, random } = newcomer(world.wayOut, by, config)
  const guest: Guest = who.desperate ? { ...comes, desperate: true } : comes
  // Who has a name is no reviewer, so that is the next one then.
  const { reviewer: _, ...others } = arrivals
  void _
  const isOnce = guest.named && config.named[guest.named].once
  const came = arrivals.came + 1
  const after = {
    ...{ ...state, random, guests: [...guests, guest] },
    luggage: withLuggageOf(world, state, guest, config),
    troubles: withoutNamed(troubles, guest.named),
    arrivals: {
      ...{ ...(guest.named ? arrivals : others), came, due },
      ...(isOnce && { met: [...(arrivals.met ?? []), guest.named!] }),
    },
  }
  // Those of the first day come at once. Later the next one waits for a step at least.
  if (!isPaced) return stepArrivals(world, after, config)
  return {
    ...{ guests: after.guests, luggage: after.luggage },
    ...{ troubles: after.troubles, arrivals: after.arrivals, random },
  }
}

/** Whether a room is left on a day besides those that others wait for, or will. */
export const hasRoomToSpare = (
  world: World,
  state: Givable &
    Pick<GameState, "guests" | "troubles" | "bookings" | "arrivals">,
  day: number,
  config: Config,
): boolean => {
  const { guests, arrivals } = state
  const others = guests.filter(({ room }) => room === null).length
  const due = arrivals.due.filter((at) => dayOf(at, config) === day).length
  return roomsFreeOn(world, state, day, config).length > others + due
}

/** The same with somebody from the town, who has got their bag: see townspeople.ts. */
export const welcomeFromTown = (
  world: World,
  state: Around,
  look: number,
  config: Config,
): Pick<GameState, "guests" | "arrivals" | "random" | "luggage"> => {
  const { guests, arrivals } = state
  // Neither a reviewer nor who has a story of their own
  const { reviewer: _, ...others } = arrivals
  const { named: __, ...troubles } = state.troubles
  void [_, __]
  const around = { ...state, arrivals: others, troubles }
  const came = newcomer(world.wayOut!, around, config)
  const guest = { ...came.guest, look }
  return {
    guests: [...guests, guest],
    luggage: withLuggageOf(world, state, guest, config),
    arrivals: { ...arrivals, came: arrivals.came + 1 },
    random: came.random,
  }
}

/** The same with who has booked a room, once it is time for them to come. */
export const stepBooked = (
  world: World,
  state: Around,
  config: Config,
): Pick<
  GameState,
  "guests" | "arrivals" | "random" | "luggage" | "bookings"
> => {
  const { guests, arrivals, random, luggage, bookings } = state
  const { kept } = bookings
  const now = timeAfter(state, config)
  const isDue = kept && now >= kept.at
  if (!isDue || kept.guest !== undefined || !world.wayOut)
    return { guests, arrivals, random, luggage, bookings }
  const came = newcomer(world.wayOut, state, config, kept.who)
  return {
    guests: [...guests, came.guest],
    luggage: withLuggageOf(world, state, came.guest, config),
    arrivals: { ...arrivals, came: arrivals.came + 1 },
    random: came.random,
    bookings: { ...bookings, kept: { ...kept, guest: came.guest.id } },
  }
}
