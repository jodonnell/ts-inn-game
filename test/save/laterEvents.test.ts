import { expect, it, vi } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { at } from "../sim/saturday"

const DAY = 5

// More events of later days than there are letters and digits to write them with.
vi.mock("@/src/sim/laterEvents", async (original) => {
  const { LATER_EVENTS: events, ...rest } =
    await original<typeof import("@/src/sim/laterEvents")>()
  const more = Array.from({ length: 100 }, (_, i) => ({
    ...events[0],
    ...{ id: `more-${i}`, comes: { from: 600, to: 660 } },
  }))
  return { ...rest, LATER_EVENTS: [...events, ...more] }
})

it("gives back every event that a long game has seen, however many there are", () => {
  const seen = LATER_EVENTS.map(({ id }) => id)
  expect(seen.length).toBeGreaterThan(100)
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const morning = DAY * MINUTES_PER_DAY
  const due = [{ id: seen.at(-1)!, at: morning + 600 }]
  const troubles = { ...game.troubles, day: DAY, seen, due }
  const state = at({ ...game, troubles }, morning + 540)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})
