import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { withAsked } from "@/src/sim/troubles"
import { at, DAY, fridayNight, minutesOf, NOBODY_COMES } from "./saturday"
import { asleepSince } from "./tired"

/*
 * A later morning, just before somebody comes in far too early: see earlyGuest.ts.
 */

const SUNDAY = 2
const { troubles } = withAsked(
  fridayNight(world),
  ...(["early-guest", SUNDAY, CONFIG] as const),
)
export const EARLY_AT = troubles.due[0].at
/** The room that whoever is asleep upstairs has. */
export const TAKEN = "room-2"

type Start = Readonly<{
  /** The day on which the only other guest checks out. */
  checksOut?: number
  /** The rooms that others have too, who stay for longer. */
  others?: readonly string[]
  players?: readonly string[]
  change?: Partial<GameState>
}>

export const beforeEarly = ({
  checksOut = SUNDAY + 1,
  others = [],
  players = ["ann"],
  change = {},
}: Start = {}): GameState => {
  const night = at(fridayNight(world, { players }), EARLY_AT - 1)
  const guests = night.guests
    .filter(({ room }) => room === TAKEN || others.includes(room ?? ""))
    .filter(({ room }, i, all) => all.findIndex((g) => g.room === room) === i)
    .map((guest): Guest => {
      const leaves = guest.room === TAKEN ? checksOut : SUNDAY + 5
      const slept = asleepSince(SUNDAY * DAY)
      return {
        ...{ ...guest, ...slept, checksOut: leaves, decided: SUNDAY },
        alarm: leaves * DAY + CONFIG.wakeToCheckOut.to,
      }
    })
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => {
      const guest = guests.find((each) => each.room === room)
      return [
        room,
        guest ? ({ kind: "guest", id: guest.id } as const) : ("rack" as const),
      ]
    }),
  )
  return {
    ...{ ...night, guests, keys, ...NOBODY_COMES },
    phone: { ...night.phone, day: SUNDAY, calls: [] },
    maid: { random: night.maid.random, day: SUNDAY },
    troubles,
    ...change,
  }
}

/** Who came in early, if they are there. */
export const earlyIn = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ cameLater, cameOn }) => cameLater && cameOn === SUNDAY)
export const theEarly = (state: GameState): Guest => {
  const guest = earlyIn(state)
  if (!guest) throw new Error("They aren't there")
  return guest
}

/** Every state from one until something is so, which it must be in time. */
export const playedUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  {
    inputs = () => ({}),
    most = 5 * 60,
  }: Readonly<{ inputs?: (state: GameState) => Inputs; most?: number }> = {},
): GameState[] => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    const state = states.at(-1)!
    if (minutesOf(state) > minutesOf(start) + most)
      throw new Error("It never came to that")
    states.push(tick(world, state, inputs(state)))
  }
  return states
}
export const isSeated = (state: GameState) =>
  earlyIn(state)?.doing === "sitting"
