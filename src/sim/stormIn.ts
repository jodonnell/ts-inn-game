import { newcomer } from "./arrivals"
import { timeAfter } from "./clock"
import type { Config } from "./config"
import { freeSeats, freeSpots } from "./routine"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import type { World } from "./world"
import { isStormedIn } from "./weather"

/*
 * A later day on which it storms from the morning to the evening: see troubles.ts. Who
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
  | "troubles"
  | "arrivals"
> &
  Parameters<typeof newcomer>[1]

/** Somebody who comes in for shelter, on their way from the street to a seat of theirs. */
const shelterer = (
  world: World,
  state: Around,
  config: Config,
): Readonly<{ guest: Guest | null; random: number }> => {
  const { step, troubles } = state
  const [seat] = [
    ...freeSeats(world, state, config),
    ...freeSpots(world, state.guests),
  ]
  if (!world.wayOut || !seat) return { guest: null, random: troubles.random }
  // By numbers of their own, so that nobody else is another for it
  const { guest, random } = newcomer(
    world.wayOut,
    { ...state, random: troubles.random },
    config,
  )
  const { alarm: _, worksHere: __, ...person } = guest
  void [_, __]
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
): Pick<GameState, "guests" | "troubles"> => {
  const { guests, troubles } = state
  const [next, ...due] = troubles.stormIn?.due ?? []
  if (next === undefined || now < next) return { guests, troubles }
  const { guest, random } = shelterer(world, state, config)
  return {
    guests: guest ? [...guests, guest] : guests,
    troubles: { ...troubles, random, stormIn: { due } },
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
): Pick<GameState, "guests" | "troubles"> => {
  const now = timeAfter(state, config)
  if (isStormedIn(state, now)) {
    const come = comeIn(world, state, now, config)
    return { ...come, guests: takeSeat(world, { ...state, ...come }, config) }
  }
  const { guests, troubles } = state
  if (!guests.some(({ shelters }) => shelters)) return { guests, troubles }
  return {
    guests: shared(
      guests,
      guests.map((guest) =>
        guest.shelters && guest.plan !== "leave" && !guest.through
          ? goOutside(guest)
          : guest,
      ),
    ),
    troubles,
  }
}
