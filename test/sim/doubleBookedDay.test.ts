import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { claimantsOf } from "@/src/sim/claims"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doubleBookedDay } from "@/src/sim/doubleBookedDay"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

it("begins on a later day, shortly before two come who have booked one room", () => {
  const players = ["ann", "bob"]
  const start = doubleBookedDay(world, { seed: 1, players })
  expect(stateOf(start, world)).toBe(start)
  expect(start.troubles.day).toBe(CONFIG.troubles.fromDay)
  expect(start.players.map(({ id }) => id)).toEqual(players)
  expect(claimantsOf(start.guests)).toEqual([])
  let state = start
  for (let i = 0; i < stepsIn(60, CONFIG); i += 1)
    state = tick(world, state, {})
  expect(claimantsOf(state.guests)).toHaveLength(2)
})
