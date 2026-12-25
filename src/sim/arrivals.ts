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
  type NameId,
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
import { isKept } from "./reserved"
import { settleRestless } from "./restless"
import type { Arrivals, GameState, Guest } from "./state"
import { insideFrontDoor } from "./ways"
import { hasUpgrade } from "./upgrades"
import type { Place, World } from "./world"

/*
 * New guests come in from the street while play goes on, and ask for a room at the
 * desk, as the walk-in of the opening does. When each comes is drawn as the game
 * starts for the first day, and for every other as it begins: one for each room that can
 * be given and is free by its evening, and at times one more. What they are like is drawn
 * as they come. A room that is reserved on that day is for none of them, and who comes for
 * it comes besides: see reservation.ts.
 */

/** Somebody who hopes for a room, before anything has come of it. */
export const HOPEFUL = {
  ...{ room: null, asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: null, unanswered: 0 },
} satisfies Partial<Guest>

/** The id of a new guest, by how many had come once they did. */
export const newGuestId = (came: number) => `guest-${came}`

/** When so many come on a day, in order, each at least so long after the one before. */
export const drawTimes = (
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
  | ("luggage" | "troubles")
> &
  Givable

/** The rooms that can be given to somebody new on a day, by its evening. */
export const roomsFreeOn = (
  world: World,
  state: Givable & Pick<GameState, "guests" | "troubles">,
  day: number,
  config: Config,
): readonly string[] =>
  roomsToGiveIn(world, state, config).filter(
    (room) =>
      !isKept(state, room) &&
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
  const { named: _, ...others } = arrivals
  void _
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
    arrivals: { ...others, day, due: drawn.due },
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

/**
 * Somebody who comes in now, with all drawn that they are like: another personality
 * and another reason than others who came in during play and are still there. Who has a
 * name is as that one always is: see named.ts.
 */
export const newcomer = (
  place: Place,
  state: Around,
  config: Config,
  name?: NameId,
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
  const others = guests.filter(({ cameLater }) => cameLater)
  const own = name && config.named[name]
  const drawnPersonality = pick(
    unlike(
      Object.keys(config.personalities) as PersonalityId[],
      others.map((each) => each.personality),
    ),
  )
  const { traits, random: afterTrait } = traitsFor(1, random, config)
  random = afterTrait
  const drawnPurpose = pick(
    unlike(
      Object.keys(config.purposes) as PurposeId[],
      others.map((each) => each.purpose),
    ),
  )
  const personality = own?.personality ?? drawnPersonality
  const purpose = own?.purpose ?? drawnPurpose
  const trait = own?.trait ?? traits[0]
  const { rates, random: afterRates } = ratesIn(config.traits[trait], random)
  random = afterRates
  const drawnNights = draw(nights)
  const checksOut = today + (own?.nights ?? drawnNights)
  const guest: Guest = {
    ...HOPEFUL,
    id: newGuestId(came),
    cameLater: true,
    look: own?.look ?? lookFor(guests, came, config),
    ...(name && { name }),
    ...{ personality, trait, purpose },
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
  const all = settleRestless(thirsty.guests, thirsty.random, config)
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
): Pick<GameState, "guests" | "arrivals" | "random" | "luggage"> => {
  const { step, playFrom, guests, luggage } = state
  const now = timeAfter({ step, playFrom }, config)
  const planned = planDay(world, state, now, config)
  const { arrivals } = planned
  const [next, ...due] = arrivals.due
  if (next === undefined || now < next || !world.wayOut)
    return { guests, luggage, ...planned }
  const { named, met, ...rest } = arrivals
  const [name, ...toCome] = named ?? []
  const { guest, random } = newcomer(
    ...([world.wayOut, { ...state, ...planned }, config, name] as const),
  )
  const nowMet = name ? [...(met ?? []), name] : met
  const came = arrivals.came + 1
  return stepArrivals(
    world,
    {
      ...{ ...state, random, guests: [...guests, guest] },
      luggage: withLuggageOf(world, state, guest, config),
      arrivals: {
        ...{ ...rest, came, due },
        ...(toCome.length > 0 && { named: toCome }),
        ...(nowMet && { met: nowMet }),
      },
    },
    config,
  )
}
