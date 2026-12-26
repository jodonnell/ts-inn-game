import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { allDone } from "./allDone"
import { frozenTick } from "./frozen"
import { ALL_REPAIRED, at, DAY, minutesOf, NOBODY_COMES } from "./saturday"
import { awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * A later day on which a room is reserved: see reservation.ts.
 */

const { reservation: rules } = CONFIG.troubles
export const ROOMS = Object.keys(world.guestRooms)
/** An ordinary room, that is reserved. */
export const RESERVED = "room-3"
export const DAY_OF_IT = CONFIG.troubles.fromDay

const { behind } = world.counter!
/** Behind the desk, across from who comes first. */
export const BY_DESK: Place = {
  x: world.desk.x,
  y: middleOf(behind).y,
}

/** Somebody who has a room, reads there and stays for days yet. */
export const lodger = (room: string, day = DAY_OF_IT): Guest => {
  const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
  const { wasHere: _, ...rest } = onlyResting(outOfBed(guest))
  void _
  return {
    ...{ ...rest, id: `in-${room}`, room, plan: "stay", doing: "reading" },
    ...{ cameOn: day - 1, checksOut: day + 3, wet: false, waited: 0 },
    ...awakeSince(day * DAY + 8 * 60),
    place: world.guestRooms[room].guestDestination,
    busyUntil: (day + 1) * DAY,
    decided: day,
  }
}

type Options = Readonly<{
  /** In minutes after midnight. */
  minute?: number
  /** Which rooms somebody has already. */
  taken?: readonly string[]
  players?: readonly string[]
  sold?: true
}>

/** That day, by default just before somebody offers more, all made up and Ann at the desk. */
export const reservedDay = ({
  minute = rules.bidsAt - 1,
  taken = [],
  players = ["ann"],
  sold,
}: Options = {}): GameState => {
  const game = createGame(world, { seed: 1, players })
  const guests = taken.map((room) => lodger(room))
  const state: GameState = {
    ...{ ...game, ...NOBODY_COMES, ...ALL_REPAIRED, ...dusted(world) },
    ...{ guests, mud: [], fixtures: allDone(game.fixtures), pileUp: 0 },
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
    phone: { ...game.phone, day: DAY_OF_IT },
    troubles: {
      ...{ random: 1, day: DAY_OF_IT, due: [], seen: [] },
      reservation: { room: RESERVED, ...(sold && { sold }) },
    },
    players: game.players.map(({ id }) => ({ id, place: BY_DESK })),
  }
  return at(state, DAY_OF_IT * DAY + minute)
}

/** Looking for writes to the state in every step takes long. */
const step: typeof tick = (world, state, inputs, config) =>
  (state.step % 50 === 0 ? frozenTick : tick)(world, state, inputs, config)

/** The first state in which something is so. */
export const when = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
  within = 5 * 60,
): GameState => {
  let state = start
  while (!isSo(state)) {
    if (minutesOf(state) >= minutesOf(start) + within)
      throw new Error("It never came to that")
    state = step(world, state, inputs(state))
  }
  return state
}

export const bidderIn = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ bids }) => bids !== undefined)
export const holderIn = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ reserves }) => reserves !== undefined)

/** What Ann can answer now. */
export const choicesIn = (state: GameState) =>
  toldTo(world, state, "ann")?.choices ?? []

/** Once somebody asks Ann something at the desk, and she could answer. */
export const asked = (start: GameState): GameState =>
  when(start, (state) => choicesIn(state).length > 0)

/** Once Ann has given this answer, and nobody talks any more. */
export const answered = (start: GameState, choice: ChoiceId): GameState => {
  const asks = asked(start)
  if (!choicesIn(asks).includes(choice)) throw new Error(`No ${choice}`)
  const next = tick(world, asks, { ann: { ...NO_INPUT, choice } })
  return when(next, ({ players: [{ talk }] }) => !talk)
}
