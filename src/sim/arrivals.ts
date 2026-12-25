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
import { settleWork } from "./purposes"
import { numberIn, seedRandom } from "./random"
import { settleRestless } from "./restless"
import { AS_REVIEWER } from "./reviewer"
import type { Arrivals, Bookings, GameState, Guest, Troubles } from "./state"
import { insideFrontDoor } from "./ways"
import { hasUpgrade } from "./upgrades"
import type { Place, World } from "./world"

/*
 * New guests come in from the street while play goes on, and ask for a room at the
 * desk, as the walk-in of the opening does. When each comes is drawn as the game
 * starts for the first day, and for every other as it begins: one for each room that can
 * be given and is free by its evening, and at times one more. What they are like is drawn
 * as they come. A room that somebody has booked for that day isn't for them, and who has
 * comes besides them: see bookings.ts.
 */

/** Somebody who hopes for a room, before anything has come of it. */
export const HOPEFUL = {
  ...{ room: null, asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: null, unanswered: 0 },
} satisfies Partial<Guest>

/** The id of a new guest, by how many had come once they did. */
export const newGuestId = (came: number) => `guest-${came}`

/** When so many come on a day, in order, each at least so long after the one before. */
const drawTimes = (
  day: number,
  count: number,
  { comes, apart }: Readonly<{ comes: TimeRange; apart: number }>,
  drawnBefore: number,
): Readonly<{ due: readonly number[]; random: number }> => {
  let random = drawnBefore
  // As if none had to be apart, and then each as much later as makes them so
  const left = { ...comes, to: comes.to - (count - 1) * apart }
  const due = Array.from({ length: count }, () => {
    const drawn = numberIn(left, random)
    random = drawn.random
    return day * MINUTES_PER_DAY + drawn.value
  })
    .toSorted((one, other) => one - other)
    .map((time, before) => time + before * apart)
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
  | ("step" | "playFrom" | "guests" | "arrivals" | "innOwns" | "random")
  | ("luggage" | "bookings" | "troubles")
> &
  Givable

/** Who is to come on a day after the first, drawn once, as it begins. */
const planDay = (
  world: World,
  state: Around,
  now: number,
  config: Config,
): Pick<GameState, "arrivals" | "random"> => {
  const { step, guests, arrivals, random } = state
  const day = dayOf(now, config)
  if (day <= arrivals.day || !insideFrontDoor(world))
    return { arrivals, random }
  const { later } = config.arrivals
  const then = { ...state, step: step + 1 }
  const free = roomsToGiveIn(world, then, config).filter(
    (room) =>
      !isBooked(state, room) &&
      !guests.some((guest) => guest.room === room && guest.checksOut > day),
  )
  const extra = numberIn(later.extra, random)
  const count = free.length + extra.value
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
 * and another reason than others who came in during play and are still there. Who has booked a
 * room stays for as long as they said. What is
 * known of one with a name takes the place of what was drawn.
 */
export const newcomer = (
  place: Place,
  state: Around,
  config: Config,
  booked?: NonNullable<Bookings["kept"]>["who"],
): Readonly<{ guest: Guest; random: number }> => {
  const { step, playFrom, guests, arrivals, innOwns } = state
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
  const others = guests.filter(({ cameLater }) => cameLater)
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
  // For what they write to be in the next day's report
  const checksOut =
    today + (isReviewer ? 1 : (known?.nights ?? books ?? drawnNights))
  const guest: Guest = {
    ...HOPEFUL,
    id: newGuestId(came),
    cameLater: true,
    ...(booked && { booked }),
    ...(named && { named }),
    look: known?.look ?? lookFor(guests, came, config),
    ...{ personality, trait, purpose },
    ...(isReviewer && AS_REVIEWER),
    ...{ cameOn: today, checksOut },
    alarm: checksOut * MINUTES_PER_DAY + draw(config.wakeToCheckOut),
    tired: { level: draw(tired), at, isFalling: false, ...rates },
    // At a rate of their own, which is drawn below
    restless: { level: 0, at, rises: 0 },
    ...{ place, plan: "comeIn" },
    ...(hasUpgrade(state, "deskCookies") && { cookies: true }),
  }
  const outside = comingIn({ innOwns }, guest, playStep, config, random)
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

/** The luggage there is once somebody new has come, with what they have in hand. */
const withTheirs = (
  world: World,
  { luggage, random }: Pick<Around, "luggage" | "random">,
  { id }: Guest,
  now: number,
  config: Config,
): GameState["luggage"] => {
  const isBrought =
    world.luggage !== undefined && dayOf(now, config) >= config.luggage.fromDay
  return isBrought
    ? { ...luggage, ...arrivingLuggage(id, random, config) }
    : luggage
}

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
  if (next === undefined || now < next || !world.wayOut)
    return { guests, luggage, troubles, ...planned }
  const { guest, random } = newcomer(
    world.wayOut,
    { ...state, ...planned },
    config,
  )
  // Who has a name is no reviewer, so that is the next one then.
  const { reviewer: _, ...others } = arrivals
  void _
  const came = arrivals.came + 1
  return stepArrivals(
    world,
    {
      ...{ ...state, random, guests: [...guests, guest] },
      luggage: withTheirs(world, state, guest, now, config),
      troubles: withoutNamed(troubles, guest.named),
      arrivals: { ...(guest.named ? arrivals : others), came, due },
    },
    config,
  )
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
    luggage: withTheirs(world, state, came.guest, now, config),
    arrivals: { ...arrivals, came: arrivals.came + 1 },
    random: came.random,
    bookings: { ...bookings, kept: { ...kept, guest: came.guest.id } },
  }
}
