import { drawTimes, newcomer } from "./arrivals"
import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { freeSeats, freeSpots } from "./routine"
import type { Seated } from "./seats"
import { shared } from "./shared"
import { withBrought, type Weather } from "@/src/shared/sim/weather"
import type { GameState, Guest, StormIn } from "./state"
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
  | "players"
  | "guests"
  | "mice"
  | "phone"
  | "random"
  | "stormIn"
  | "weather"
  | "arrivals"
> &
  Seated &
  Parameters<typeof newcomer>[1]

/** The weather with that storm in it, for it to be the same everywhere. */
const stormyIn = (
  weather: Weather,
  { random, from, until }: StormIn,
  { stormIn: { fades } }: Config,
): Weather =>
  withBrought(weather, {
    ...{ is: "rain", strength: 1, seed: random },
    ...{ from, full: from + fades, clearsFrom: until - fades, over: until },
  })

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
  const stormIn: StormIn = {
    // As good as by chance
    random: randomBelow(state.step, 2 ** 31).random,
    from: Math.floor(now),
    until: day * MINUTES_PER_DAY + until.value,
    due,
  }
  const { weather } = state
  return {
    ...{ ...state, random, stormIn },
    ...(weather && { weather: stormyIn(weather, stormIn, config) }),
  }
}

/**
 * What goes for all of them, as nothing goes by it: they never sleep here, or go out from
 * here, and nobody knows them. So a save has nothing to say of it: see byRoom.ts.
 */
export const alikeIn = ({ traits, restless }: Config) => {
  const { rises, falls } = traits.ordinary
  return {
    ...({ personality: "ordinary", trait: "ordinary" } as const),
    ...({ purpose: "rest", cameOn: 0, checksOut: 1 } as const),
    ...({ shelters: true, waited: null } as const),
    tired: {
      ...{ level: 0, at: 0, isFalling: false },
      ...{ rises: rises.from, falls: falls.from },
    },
    restless: { level: 0, at: 0, rises: restless.rises.from },
  } satisfies Partial<Guest>
}

/** Nobody else who is there has this id. */
const freeId = (guests: readonly Guest[]): string => {
  const ids = guests.map((_, i) => `shelter-${i + 1}`)
  const isFree = (id: string) => !guests.some((guest) => guest.id === id)
  return ids.find(isFree) ?? `shelter-${guests.length + 1}`
}

/** Somebody who comes in for shelter, on their way from the street to a seat of theirs. */
const shelterer = (
  world: World,
  state: Around,
  drawnBefore: number,
  config: Config,
): Readonly<{ guest: Guest | null; random: number }> => {
  const [seat] = [...freeSeats(world, state), ...freeSpots(world, state.guests)]
  if (!world.wayOut || !seat) return { guest: null, random: drawnBefore }
  // By numbers of their own, so that nobody else is another for it.
  const { guest, random } = newcomer(
    world.wayOut,
    { ...state, random: drawnBefore },
    config,
  )
  const {
    alarm: _,
    worksHere: __,
    cookies: ___,
    craving: ____,
    ...person
  } = guest
  void [_, __, ___, ____]
  const goes = { plan: "goSit", seat: seat.id } as const
  return {
    guest: {
      ...{ ...person, ...alikeIn(config), ...goes },
      id: freeId(state.guests),
    },
    random,
  }
}

/** Somebody who has their place, where what they were in outside has dried. */
const driedUp = (guest: Guest): Guest => {
  const { plan, shelters, wet } = guest
  if (!shelters || !wet || (plan !== "sit" && plan !== "stand")) return guest
  const { mudLeft: _, hallMud: __, ...dry } = guest
  void [_, __]
  return { ...dry, wet: false, sinceMud: 0 }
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
const goOutside = ({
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
const takeSeat = (world: World, around: Around): GameState["guests"] => {
  const { guests } = around
  const stands = guests.find(({ plan }) => plan === "stand")
  if (!stands) return guests
  const [seat] = freeSeats(world, around)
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
    const seated = takeSeat(world, { ...state, ...come })
    return { ...come, guests: shared(seated, seated.map(driedUp)) }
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
