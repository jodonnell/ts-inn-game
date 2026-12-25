import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { envyOf } from "@/src/sim/envy"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { PRESS } from "./states"

const until = (start: GameState, isSo: (state: GameState) => boolean) => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 60 * CONFIG.stepsPerSecond) throw new Error("It never came to that")
    state = tick(world, state, {})
  }
  return state
}

it("begins a game just before a guest rings for a coffee that others envy", () => {
  const start = rehearsalOf(world, "coffee-envy", ["p1"])!
  expect(stateOf(start, world)).toBe(start)
  expect(dayOf(timeOf(start, CONFIG), CONFIG)).toBe(CONFIG.troubles.fromDay)
  const rung = until(start, ({ phone }) => phone.rings !== undefined)
  expect(rung.phone.calls).toMatchObject([{ what: "coffee" }])
  const { by } = rung.phone.rings!
  const caller = rung.guests.find(({ id }) => id === by)!
  // As if somebody had taken the call, and brought it
  const wants = { what: "coffee", since: rung.step } as const
  const { rings: _, ...phone } = rung.phone
  void _
  const asked: GameState = {
    ...rung,
    phone: { ...phone, calls: [] },
    guests: rung.guests.map((guest) =>
      guest === caller ? { ...guest, wants } : guest,
    ),
    cups: { "cup-1": { kind: "carried", by: "p1" } },
    players: [{ id: "p1", place: caller.place }],
  }
  const served = tick(world, asked, { p1: PRESS })
  const envious = served.guests.filter(
    ({ room }) => envyOf(served, room) === caller.room,
  )
  expect(envious.length).toBeGreaterThan(1)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "goose", ["p1"])).toBeUndefined()
})
