import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import { settleCravings } from "./coffee"
import {
  CONFIG,
  type Config,
  type PersonalityId,
  type TimeRange,
} from "./config"
import { ratesIn, traitsFor } from "./meters"
import { comingIn } from "./mud"
import { purposesFor, settleWork } from "./purposes"
import { numberIn, seedRandom } from "./random"
import { settleRestless } from "./restless"
import type { Arrivals, GameState, Guest } from "./state"
import { insideFrontDoor } from "./ways"
import type { Place, World } from "./world"

/*
 * New guests come in from the street while play goes on, and ask for a room at the
 * desk, as the walk-in of the opening does. When each comes is drawn as the game
 * starts, and what they are like as they come.
 */

/** Somebody who hopes for a room, before anything has come of it. */
export const HOPEFUL = {
  ...{ room: null, asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: null, unanswered: 0 },
} satisfies Partial<Guest>

/** The id of a new guest, by how many had come once they did. */
export const newGuestId = (came: number) => `guest-${came}`

/** Who is to come in a new game. Nobody is without a front door to come in by. */
export const arrivalsFor = (
  world: World,
  seed: number,
  { arrivals: { onDays, comes } }: Config = CONFIG,
): Arrivals => {
  if (!insideFrontDoor(world)) return { came: 0, due: [] }
  // Another seed than the phone's, so that neither goes by the other
  let random = seedRandom(seed ^ 0x5eed)
  const due = onDays.flatMap((count, day) =>
    Array.from({ length: count }, () => {
      const drawn = numberIn(comes, random)
      random = drawn.random
      return day * MINUTES_PER_DAY + drawn.value
    }).toSorted((one, other) => one - other),
  )
  return { came: 0, due }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "arrivals" | "random"
>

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

/** Somebody who comes in now, with all drawn that they are like. */
const newcomer = (
  place: Place,
  { step, playFrom, guests, arrivals, random: drawnBefore }: Around,
  config: Config,
): Readonly<{ guest: Guest; random: number }> => {
  const { nights, tired } = config.arrivals
  const playStep = playStepAt({ step: step + 1, playFrom })
  const now = minutesAt(playStep, config)
  const [at, today] = [Math.floor(now), dayOf(now, config)]
  const came = arrivals.came + 1
  let random = drawnBefore
  const draw = (range: TimeRange) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const personalities = Object.keys(config.personalities) as PersonalityId[]
  const personality = personalities[draw({ from: 0, to: personalities.length })]
  const { traits, random: afterTrait } = traitsFor(1, random, config)
  const { purposes, random: afterPurpose } = purposesFor(
    ...([traits, afterTrait, config] as const),
  )
  const [trait] = traits
  const { rates, random: afterRates } = ratesIn(
    ...([config.traits[trait], afterPurpose] as const),
  )
  random = afterRates
  const checksOut = today + draw(nights)
  const guest: Guest = {
    ...HOPEFUL,
    id: newGuestId(came),
    cameLater: true,
    look: lookFor(guests, came, config),
    ...{ personality, trait, purpose: purposes[0] },
    ...{ cameOn: today, checksOut },
    alarm: checksOut * MINUTES_PER_DAY + draw(config.wakeToCheckOut),
    tired: { level: draw(tired), at, isFalling: false, ...rates },
    // At a rate of their own, which is drawn below
    restless: { level: 0, at, rises: 0 },
    ...{ place, plan: "comeIn" },
  }
  const outside = comingIn(guest, playStep, config, random)
  const settled = settleWork([outside.guest], outside.random, config)
  const thirsty = settleCravings(settled.guests, settled.random, config, at)
  const all = settleRestless(thirsty.guests, thirsty.random, config)
  return { guest: all.guests[0], random: all.random }
}

/** The guests after a step, with who comes in it at the end of the street. */
export const stepArrivals = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "arrivals" | "random"> => {
  const { step, playFrom, guests, arrivals } = state
  const now = minutesAt(playStepAt({ step: step + 1, playFrom }), config)
  const [next, ...due] = arrivals.due
  if (next === undefined || now < next || !world.wayOut)
    return { guests, arrivals, random: state.random }
  const { guest, random } = newcomer(world.wayOut, state, config)
  const came = arrivals.came + 1
  return stepArrivals(
    world,
    { ...state, guests: [...guests, guest], arrivals: { came, due }, random },
    config,
  )
}
