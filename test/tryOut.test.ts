import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { dayWith } from "@/src/tryOut"

it("starts on a later day on which somebody soon comes in with a dog", () => {
  const start = dayWith("dog", 1, ["ann"])!
  expect(todayOf(start, CONFIG)).toBe(CONFIG.troubles.fromDay)
  expect(stateOf(start, innWorld)).toBe(start)
  let state = start
  for (let i = 0; i < stepsIn(10, CONFIG); i += 1)
    state = tick(innWorld, state, {})
  expect(state.dog).toBeDefined()
  expect(stateOf(state, innWorld)).toBe(state)
})

it("knows of no other event", () => {
  expect(dayWith("elephant", 1, ["ann"])).toBeUndefined()
  expect(dayWith(null, 1, ["ann"])).toBeUndefined()
})
