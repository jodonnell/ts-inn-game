import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Place, World } from "@/src/sim/world"
import { dusted } from "../dusted"
import { at, HOUR, minutesOf } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * Guests who are up on a quiet day, and may come down to sit in the lobby.
 */

export const ROOM = "room-4"
const { restless } = CONFIG
/** Nothing goes wrong, as it does on the first day: see firstDay.ts. */
const QUIET: Config = {
  ...CONFIG,
  firstDay: {
    ...{ ...CONFIG.firstDay, wind: 0, windOver: 0, crowdBy: 0 },
    ...{ powerOut: 0, powerBy: 0, pileUp: 0, pileUpBy: 0, quiet: 0 },
  },
}
/** Everyone who can goes down as soon as they have read for long enough. */
export const EAGER: Config = {
  ...QUIET,
  restless: { ...restless, goFrom: 0 },
}
/** Nobody ever wants to get out of their room. */
export const NEVER: Config = {
  ...QUIET,
  restless: { ...restless, goFrom: restless.full + 1 },
}

type Start = Readonly<{
  /** Who of those from the start is there, by their rooms. */
  rooms?: readonly string[]
  minutes?: number
  change?: Partial<Guest>
  players?: Readonly<Record<string, Place>>
  seed?: number
}>
/**
 * A morning in the manager's room, with these guests about to put down their phones,
 * who want no coffee, and have been for their walk.
 */
export const morning = ({
  rooms = [ROOM],
  minutes = 10 * HOUR,
  change = {},
  players,
  seed = 1,
}: Start = {}): GameState => {
  const ids = Object.keys(players ?? { ann: 0, bob: 0 })
  const game = createGame(world, { seed, players: ids })
  const guests = game.guests
    .filter(({ room }) => room !== null && rooms.includes(room))
    .map((guest): Guest => {
      const { craving: _, ...rested } = outOfBed(onlyResting(guest))
      void _
      return {
        ...{ ...rested, trait: "ordinary" },
        doing: "reading",
        ...{ checksOut: 9, decided: 0, busyUntil: minutes, walked: true },
        ...awakeSince(minutes - HOUR),
        restless: { ...atEase.restless, at: minutes },
        ...change,
      }
    })
  const keys = Object.fromEntries(
    Object.keys(game.keys).map((room) => {
      const guest = guests.find((each) => each.room === room)
      return [
        room,
        guest ? ({ kind: "guest", id: guest.id } as const) : ("rack" as const),
      ]
    }),
  )
  const mice = Object.fromEntries(
    Object.keys(game.mice).map((room) => [room, "gone" as const]),
  )
  return at(
    {
      ...{ ...game, guests, keys, mice, mud: [], ...dusted(world) },
      // No call comes unless a test wants one.
      phone: { ...game.phone, day: 0, calls: [] },
      players: game.players.map((player) => ({
        ...player,
        place: players?.[player.id] ?? player.place,
      })),
    },
    minutes,
  )
}

/** Every state from one until something is so, which it must be in time. */
export const untilSo = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  config = EAGER,
  most = 6 * HOUR,
  inn: World = world,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    const last = states.at(-1)!
    if (minutesOf(last) > minutesOf(start) + most)
      throw new Error("It never came to that")
    states.push(tick(inn, last, {}, config))
  }
  return states
}
export const guestIn = ({ guests }: GameState, room = ROOM) =>
  guests.find((guest) => guest.room === room)!
