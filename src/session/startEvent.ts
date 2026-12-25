import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"

/*
 * The state in which an event of the later days is about to begin, to try it out without
 * playing until it comes: `?event=two-singers`, only in a development build. With
 * `&seat=1`, and `?seat=2` in another window, two play it.
 */

/** The morning of the first Monday, just after players have got up. */
const MONDAY = 3
const NOW = MONDAY * MINUTES_PER_DAY + CONFIG.bedtime.wakeAt + 2

type Options = Readonly<{ seed: number; players: readonly string[] }>

/** An inn in which everybody who was there from the start is still asleep. */
const asleepOnMonday = (options: Options): GameState => {
  const game = createGame(innWorld, options)
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map(({ hungover: _, alarm: __, ...guest }): Guest => {
      void [_, __]
      const { craving, restless, tired } = guest
      const level = CONFIG.tiredness.full / 2
      return {
        ...{ ...guest, checksOut: MONDAY + 2 },
        tired: { ...tired, level, at: NOW },
        restless: { ...restless, at: NOW },
        ...(craving && { craving: { ...craving, at: NOW } }),
      }
    })
  return {
    ...{ ...game, guests, mud: [] },
    step: stepsIn(NOW - CONFIG.startMinute, CONFIG),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    troubles: { ...game.troubles, day: MONDAY },
  }
}

/** Two of them are on their way home from a party: see duet.ts in src/sim. */
const twoSingers = (options: Options): GameState => {
  const state = asleepOnMonday(options)
  const { apart } = CONFIG.troubles.twoSingers
  const [second, first] = state.guests.slice(-2)
  const comesHome = (guest: Guest, other: Guest, back: number): Guest => {
    const { doing: _, abed: __, ...up } = guest
    void [_, __]
    return {
      ...{ ...up, plan: "out", place: innWorld.wayOut!, decided: MONDAY - 1 },
      tired: { ...guest.tired, isFalling: false },
      ...{ busyUntil: back, duet: { with: other.id, back } },
    }
  }
  return {
    ...state,
    guests: state.guests.map((guest) =>
      guest === first
        ? comesHome(first, second, NOW + 10)
        : guest === second
          ? comesHome(second, first, NOW + 10 + apart)
          : guest,
    ),
  }
}

const EVENTS = { "two-singers": twoSingers } as const
export type EventId = keyof typeof EVENTS

export const isEvent = (name: string | null): name is EventId =>
  name !== null && Object.hasOwn(EVENTS, name)

export const startOfEvent = (event: EventId, options: Options): GameState =>
  EVENTS[event](options)
