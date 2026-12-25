import { drawTimes, newcomer } from "./arrivals"
import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn, randomBelow } from "./random"
import { freeSeats, freeSpots } from "./routine"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import type { World } from "./world"
import { isStormedIn } from "./storm"

/*
 * A later day on which it storms from the morning to the evening: see laterEvents.ts. Who
 * stays on is on vacation indoors, and wants out of their room all day long: see
 * outings.ts and routine.ts. People from the street come in for shelter too. They have no
 * room and want none, take the seats, bring mud, and leave once it is over. Who finds no
 * seat stands about until one is free.
 */

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "visit"
  | "players"
  | "guests"
  | "mice"
  | "phone"
  | "random"
  | "stormIn"
  | "arrivals"
> &
  Parameters<typeof newcomer>[1]

/** The state with such a storm from now on, and with when each comes in for shelter. */
export const startStormIn = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const { ends, shelter, comes, apart } = config.stormIn
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const until = numberIn(ends, state.random)
  const count = numberIn(shelter, until.random)
  const { due, random } = drawTimes(
    ...([day, count.value, { comes, apart }, count.random] as const),
  )
  return {
    ...{ ...state, random },
    stormIn: {
      // As good as by chance
      random: randomBelow(state.step, 2 ** 31).random,
      from: Math.floor(now),
      until: day * MINUTES_PER_DAY + until.value,
      due,
    },
  }
}

/** Somebody who comes in for shelter, on their way from the street to a seat of theirs. */
const shelterer = (
  world: World,
  state: Around,
  drawnBefore: number,
  config: Config,
): Readonly<{ guest: Guest | null; random: number }> => {
  const { step } = state
  const [seat] = [
    ...freeSeats(world, state, config),
    ...freeSpots(world, state.guests),
  ]
  if (!world.wayOut || !seat) return { guest: null, random: drawnBefore }
  // By numbers of their own, so that nobody else is another for it
  const { guest, random } = newcomer(
    world.wayOut,
    { ...state, random: drawnBefore },
    config,
  )
  const { alarm: _, worksHere: __, cookies: ___, ...person } = guest
  void [_, __, ___]
  const id = `shelter-${step + 1}`
  const goes = { id, shelters: true, plan: "goSit", seat: seat.id } as const
  return { guest: { ...person, ...goes }, random }
}

/** The state with who is due by now on their way in. */
const comeIn = (
  world: World,
  state: Around,
  now: number,
  config: Config,
): Pick<GameState, "guests" | "stormIn"> => {
  const { guests, stormIn } = state
  const [next, ...due] = stormIn?.due ?? []
  if (!stormIn || next === undefined || now < next) return { guests, stormIn }
  const { guest, random } = shelterer(world, state, stormIn.random, config)
  return {
    guests: guest ? [...guests, guest] : guests,
    stormIn: { ...stormIn, random, due },
  }
}

/** Somebody who came in for shelter, and goes for good. */
export const goOutside = ({
  seat: _,
  cup: __,
  doing: ___,
  busyUntil: ____,
  ...guest
}: Guest): Guest => {
  void [_, __, ___, ____]
  return { ...guest, plan: "leave" }
}

/** One of those who stand about takes a seat that is free. */
const takeSeat = (
  world: World,
  around: Around,
  config: Config,
): GameState["guests"] => {
  const { guests } = around
  const stands = guests.find(({ plan }) => plan === "stand")
  if (!stands) return guests
  const [seat] = freeSeats(world, around, config)
  if (!seat) return guests
  return guests.map((guest) =>
    guest === stands ? { ...guest, plan: "goSit", seat: seat.id } : guest,
  )
}

/** The guests as they begin a step, with those who come in from the storm or go again. */
export const stepStormIn = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "stormIn"> => {
  const now = timeAfter(state, config)
  if (isStormedIn(state, now)) {
    const come = comeIn(world, state, now, config)
    return { ...come, guests: takeSeat(world, { ...state, ...come }, config) }
  }
  const { guests } = state
  const stormIn = null
  if (!guests.some(({ shelters }) => shelters)) return { guests, stormIn }
  return {
    guests: shared(
      guests,
      guests.map((guest) =>
        guest.shelters && guest.plan !== "leave" && !guest.through
          ? goOutside(guest)
          : guest,
      ),
    ),
    stormIn,
  }
}
