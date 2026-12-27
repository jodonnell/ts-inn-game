import { CONFIG, type CallerId, type Config } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { allDone } from "./allDone"
import { frozenTick } from "./frozen"
import { ALL_REPAIRED, at, DAY, minutesOf, NOBODY_COMES } from "./saturday"
import { PRESS } from "./states"
import { awakeSince, onlyResting, outOfBed } from "./tired"
import { busyMorning } from "./busyMorning"

/*
 * Evenings on which somebody phones from outside, and asks for a room for tomorrow.
 */

const { bookings: rules, playerHalfSize: half } = CONFIG
export const ROOMS = Object.keys(world.guestRooms)

/** The config in which somebody asks on every day, and always the same one. */
export const everyDay = (who: CallerId = "planner"): Config => ({
  ...CONFIG,
  bookings: { ...rules, percent: 100, who: [who] },
})

const { behind } = world.counter!
export const BY_PHONE: Place = {
  x: middleOf(world.phone!).x,
  y: behind.y + behind.height - half - 1,
}

/** Somebody who has a room, reads there and stays until so many days after this one. */
export const lodger = (room: string, day: number, days: number): Guest => {
  const [guest] = busyMorning(world, { seed: 1, players: ["ann"] }).guests
  const rest = onlyResting(outOfBed(guest))
  return {
    ...{
      ...rest,
      id: `in-${room}`,
      wasHere: true,
      room,
      plan: "stay",
      doing: "reading",
    },
    ...{ cameOn: day - 1, checksOut: day + days, wet: false, waited: 0 },
    ...awakeSince(day * DAY + 8 * 60),
    place: world.guestRooms[room].guestDestination,
    busyUntil: (day + 1) * DAY,
    decided: day,
  }
}

/** A moment before anybody could phone on a day, with all made up and Ann by the phone. */
export const evening = ({
  day = 1,
  guests = [],
  players = ["ann"],
}: {
  day?: number
  guests?: readonly Guest[]
  players?: readonly string[]
} = {}): GameState => {
  const game = busyMorning(world, { seed: 1, players })
  const state: GameState = {
    ...{ ...game, ...NOBODY_COMES, ...ALL_REPAIRED, ...dusted(world) },
    ...{ guests, mud: [], fixtures: allDone(game.fixtures) },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    keys: Object.fromEntries(
      ROOMS.map((room) => {
        const id = guests.find((guest) => guest.room === room)?.id
        return [room, id === undefined ? "rack" : { kind: "guest", id }]
      }),
    ),
    bookings: game.bookings,
    // Nothing is drawn to go wrong on that day.
    troubles: { ...game.troubles, day },
    // The bank was paid the evening before.
    paidUp: day - 1,
    // No guest calls, so that only those from outside do
    phone: { ...game.phone, day },
    players: game.players.map(({ id }) => ({ id, place: BY_PHONE })),
  }
  return at(state, day * DAY + rules.calls.from - 1)
}

type Run = Readonly<{
  inputs?: (state: GameState) => Inputs
  config?: Config
  /** For how many minutes it is waited at most. */
  within?: number
}>

/** Nobody writes to the state in most steps, and to look for that takes long. */
const STEPS: typeof frozenTick = (world, state, inputs = {}, config) =>
  (state.step % 50 === 0 || Object.keys(inputs).length > 0 ? frozenTick : tick)(
    ...([world, state, inputs, config] as const),
  )

/** The states from one until something is so, or undefined if it never is. */
export const run = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  { inputs = () => ({}), config = everyDay(), within = 4 * 60 }: Run = {},
): readonly GameState[] | undefined => {
  const states = [start]
  const latest = minutesOf(start) + within
  for (let state = start; !isSo(state); states.push(state)) {
    if (minutesOf(state) >= latest) return undefined
    state = STEPS(world, state, inputs(state), config)
  }
  return states
}
/** The first state in which something is so. */
export const when = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  options?: Run,
): GameState => {
  const states = run(start, isSo, options)
  if (!states) throw new Error("It never came to that")
  return states.at(-1)!
}

export const rings = ({ phone }: GameState) => phone.rings !== undefined

/** The phone as it has been answered. */
export const taken = (start: GameState, options?: Run): GameState => {
  const ringing = when(start, rings, options)
  return frozenTick(
    world,
    ringing,
    { ann: PRESS },
    options?.config ?? everyDay(),
  )
}

/** The state once Ann has given this answer, and the caller has hung up. */
export const answered = (
  start: GameState,
  choice: "keepRoom" | "noRoomTomorrow",
  options?: Run,
): GameState =>
  when(taken(start, options), ({ players: [{ talk }] }) => !talk, {
    ...options,
    inputs: (state): Inputs =>
      toldTo(world, state, "ann")?.choices.includes(choice)
        ? { ann: { ...NO_INPUT, choice } }
        : {},
  })

export const bookedIn = (state: GameState): Guest | undefined =>
  state.guests.find(({ booked }) => booked !== undefined)

/**
 * The next day, a moment before somebody comes who has booked this room, with Ann across
 * the desk from where they are to stand, and its key in her hand.
 */
export const dayOfBooking = (
  who: CallerId,
  room: string,
  guests: readonly Guest[] = [],
): GameState => {
  const start = evening({ guests })
  const comes = 2 * DAY + rules.comes.from
  return at(
    {
      ...start,
      bookings: { ...start.bookings, day: 1, kept: { who, room, at: comes } },
      keys: { ...start.keys, [room]: { kind: "player", id: "ann" } },
      players: [{ id: "ann", place: { x: world.desk.x, y: BY_PHONE.y } }],
    },
    comes - 1,
  )
}

/** Every state from then until they have moved in, with Ann off to where she is in nobody's way. */
export const movedIn = (
  who: CallerId,
  room: string,
  guests?: readonly Guest[],
): GameState => {
  const waits = when(
    dayOfBooking(who, room, guests),
    (state) => bookedIn(state)?.plan === "wait",
  )
  const goes = when(waits, (state) => bookedIn(state)?.plan === "walk", {
    inputs: () => ({ ann: PRESS }),
  })
  const place = world.rooms["manager-room"].markers.entrance
  const away = { ...goes, players: [{ id: "ann", place }] }
  return when(away, (state) => bookedIn(state)?.plan === "stay")
}
