import { expect, it } from "vitest"
import { stepArrivals } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { stepReservation } from "@/src/sim/reservation"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { DAY_OPENED, grownInn, innWithWing, wing } from "./grownInn"
import { tick } from "@/src/sim/tick"
import { at } from "./saturday"

/* The sign out front goes for the rooms of a wing as for any others: see vacancy.ts. */

/** The morning of the day on which the wing opens, with all who are to come yet to do so. */
const morning = tick(innWorld, innWithWing(DAY_OPENED, DAY_OPENED), {})
const [open] = wing.guestRooms

/** All who come in on a day on which one is due for each room of the wing that is open. */
const comeIn = (change: Partial<GameState>, desperatePercent: number) => {
  const config: Config = {
    ...CONFIG,
    arrivals: { ...CONFIG.arrivals, desperatePercent },
  }
  const noon = DAY_OPENED * MINUTES_PER_DAY + 12 * 60
  const rooms = wing.guestRooms.filter((room) => !wing.boardedUp.includes(room))
  const arrivals = {
    ...morning.arrivals,
    ...{ day: DAY_OPENED, due: rooms.map((_, i) => noon + i) },
  }
  const state = at(
    { ...morning, ...change, guests: [], arrivals },
    noon + rooms.length,
  )
  // One in each step
  const next = rooms.reduce<GameState>(
    (each) => ({ ...each, ...stepArrivals(grownInn, each, config) }),
    state,
  )
  expect(stateOf(next, innWorld)).toBe(next)
  expect(next.arrivals.due).toEqual([])
  return { rooms, guests: next.guests }
}

it("lets nobody in for the rooms of a wing while it is off, but the desperate", () => {
  const on = comeIn({}, 0)
  expect(on.guests).toHaveLength(on.rooms.length)
  expect(comeIn({ noVacancy: true }, 0).guests).toEqual([])
  const { guests, rooms } = comeIn({ noVacancy: true }, 100)
  expect(guests).toHaveLength(rooms.length)
  expect(guests.every(({ desperate }) => desperate)).toBe(true)
})

it("has who reserved a room of a wing come though it is off", () => {
  const { comesAt } = CONFIG.troubles.reservation
  const state: GameState = {
    ...at(morning, DAY_OPENED * MINUTES_PER_DAY + comesAt),
    ...{ guests: [], noVacancy: true },
    troubles: {
      ...morning.troubles,
      ...{ day: DAY_OPENED, due: [], reservation: { room: open } },
    },
  }
  // The last step before that minute, for them to come in the next
  const steps = [{ ...state, step: state.step - 1 }, state]
  const came = steps.flatMap(
    (each) => stepReservation(grownInn, each, CONFIG).guests ?? [],
  )
  expect(came.map(({ reserves }) => reserves)).toContain(open)
})
