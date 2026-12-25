import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { isKept } from "@/src/sim/reserved"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { DAY, minutesOf } from "./saturday"

it("begins a game on a day with a reserved room, an hour before somebody offers more", () => {
  let state = rehearsalOf(world, "reservation", ["p1"])!
  const { room } = state.troubles.reservation!
  expect(isKept(state, room)).toBe(true)
  expect(stateOf(state, world)).toBe(state)
  expect(state.players[0].inBed).toBeUndefined()
  const { bidsAt } = CONFIG.troubles.reservation
  const comes = CONFIG.troubles.fromDay * DAY + bidsAt
  expect(minutesOf(state)).toBeLessThan(comes - 30)
  while (minutesOf(state) < comes + 1) state = tick(world, state, {})
  expect(state.guests.some(({ bids }) => bids === room)).toBe(true)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "nothing", ["p1"])).toBeUndefined()
})
