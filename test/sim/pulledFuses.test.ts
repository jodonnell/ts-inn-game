import { expect, it } from "vitest"
import { blackoutOf } from "@/src/sim/blackout"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { cutStrikes } from "@/src/sim/lightning"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { DAY, fridayNight, HOUR, at } from "./saturday"

it("goes out with no lightning, or word of what to do, if somebody pulls the fuses", () => {
  const start = at(fridayNight(world), 2 * DAY + 15 * HOUR)
  let state = cutPower(start, true)
  expect(isPowerOut(state)).toBe(true)
  expect(stateOf(state, world)).toBe(state)
  expect(blackoutOf(state, CONFIG)).toBe("failing")
  for (let i = 0; i < 8 * CONFIG.stepsPerSecond; i += 1) {
    state = tick(world, state, {})
    expect(cutStrikes(state, CONFIG)).toEqual([])
    expect(state.players[0].said).toBeUndefined()
  }
  expect(isPowerOut(state)).toBe(true)
})
