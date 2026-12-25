import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { startTrouble } from "@/src/trouble"

it("starts a game in which a snowball fight soon comes in", () => {
  let state = startTrouble("snowballs", "p1")!
  expect(stateOf(state, innWorld)).toBe(state)
  // Where it happens
  const [{ place }] = state.players
  expect(roomAt(innWorld, place)).toBe(roomAt(innWorld, innWorld.desk))
  for (let i = 0; i < stepsIn(10, CONFIG); i += 1)
    state = tick(innWorld, state, {})
  expect(state.snowFight).toBeDefined()
})

it("knows no other trouble", () => {
  expect(startTrouble("dragons", "p1")).toBeNull()
  expect(startTrouble(null, "p1")).toBeNull()
})
