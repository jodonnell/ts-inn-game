import { newcomer, roomsFreeOn, withLuggageOf } from "./arrivals"
import { MINUTES_PER_DAY, timeAfter, todayOf } from "./clock"
import type { Config } from "./config"
import { isTaken } from "./freeRooms"
import { roomsToGiveIn } from "./openRooms"
import { randomBelow } from "@/src/shared/sim/random"
import type { GameState, Guest } from "./state"
import { saysVacancy } from "./vacancy"
import type { World } from "./world"

/*
 * A room that somebody has reserved, on some later days: see laterEvents.ts. Nobody else is
 * offered it or gets its key: see reserved.ts. In the afternoon somebody comes who offers
 * more for that room, for a night, unless the sign out front is off. A player can sell it
 * to them, or say that it is reserved, and then they go. Whoever has reserved it comes
 * later, for some nights. If it is sold, they are offered another, which they mind, or go.
 * The reservation is over once they have a room, or are gone.
 */

/**
 * The state once a room is reserved for this day: any that is free by its evening. One
 * fewer comes in then who would want it. Nothing changes if no room is free.
 */
export const reserveRoom = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { arrivals, troubles } = state
  const day = todayOf(state, config)
  const free = roomsFreeOn(world, state, day, config)
  if (free.length === 0) return state
  const { value, random } = randomBelow(state.random, free.length)
  return {
    ...{ ...state, random },
    arrivals: { ...arrivals, due: arrivals.due.slice(0, -1) },
    troubles: { ...troubles, reservation: { room: free[value] } },
  }
}

/**
 * The morning of such a day to try it out: all guests have left, and as many new ones come
 * shortly before somebody offers more as there are other rooms, once the storm has closed
 * those that it does. So it is a pity to lose one.
 */
export const readyToReserve = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const day = todayOf(state, config)
  const from = day * MINUTES_PER_DAY + config.troubles.reservation.bidsAt - 55
  const others = roomsToGiveIn(world, state, config).length - 1
  return {
    ...{ ...state, guests: [] },
    keys: Object.fromEntries(
      Object.keys(state.keys).map((room) => [room, "rack"]),
    ),
    // Reserving a room takes the last of them.
    arrivals: {
      ...{ day, came: 0 },
      due: Array.from(
        { length: others + 1 },
        (_, i) => from + i * config.arrivals.later.apart,
      ),
    },
  }
}

/** Whether whoever has reserved a room has come, and has none yet. */
export const isAwaited = (
  { guests }: Pick<GameState, "guests">,
  reserved: string,
): boolean =>
  guests.some(
    ({ reserves, room, plan }) =>
      reserves === reserved && room === null && plan !== "leave",
  )

/** Whether somebody still wants a room that was sold to them, or has it. */
const isWanted = ({ guests }: Pick<GameState, "guests">, sold: string) =>
  isTaken(guests, sold) ||
  guests.some(
    ({ bids, room, plan }) =>
      bids === sold && room === null && plan !== "leave",
  )

type Around = Parameters<typeof newcomer>[1] & Pick<GameState, "players">

/** The state with somebody new, who comes for this room and stays so many nights. */
const withSomebody = (
  world: World,
  state: Around,
  comesFor: Pick<Guest, "reserves" | "bids">,
  nights: number,
  config: Config,
): Pick<GameState, "guests" | "arrivals" | "random" | "luggage"> => {
  const { guests, arrivals } = state
  if (!world.wayOut) return state
  const { guest, random } = newcomer(world.wayOut, state, config)
  const checksOut = guest.cameOn + nights
  const later = (checksOut - guest.checksOut) * MINUTES_PER_DAY
  const alarm = guest.alarm! + later
  return {
    guests: [...guests, { ...guest, ...comesFor, checksOut, alarm }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
    luggage: withLuggageOf(world, state, guest, config),
    random,
  }
}

/** The state after a step, with who comes for the room that is reserved, and what became of it. */
export const stepReservation = (
  world: World,
  state: Around,
  config: Config,
): Partial<GameState> => {
  const { step, playFrom, players, guests, arrivals, random, troubles } = state
  const { reservation, ...others } = troubles
  const as = { guests, arrivals, random, troubles }
  if (!reservation) return as
  const { bidsAt, comesAt, nights } = config.troubles.reservation
  const { room, sold } = reservation
  const now = timeAfter({ step, playFrom }, config)
  const before = timeAfter({ step: step - 1, playFrom }, config)
  const timeOfDay = (minute: number) => troubles.day * MINUTES_PER_DAY + minute
  const isNow = (minute: number) =>
    now >= timeOfDay(minute) && before < timeOfDay(minute)
  if (isNow(bidsAt) && saysVacancy(state))
    return { ...as, ...withSomebody(world, state, { bids: room }, 1, config) }
  if (isNow(comesAt)) {
    const comesFor = { reserves: room }
    return { ...as, ...withSomebody(world, state, comesFor, nights, config) }
  }
  if (now >= timeOfDay(comesAt) && !isAwaited(state, room))
    return { ...as, troubles: others }
  const isSoldNow = players.some(
    ({ said }) => said?.choice === "sellRoom" && said.since === step + 1,
  )
  if (isSoldNow)
    return { ...as, troubles: { ...others, reservation: { room, sold: true } } }
  if (sold && !isWanted(state, room))
    return { ...as, troubles: { ...others, reservation: { room } } }
  return as
}
