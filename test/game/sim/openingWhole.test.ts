import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { openingInTown } from "@/src/game/sim/opening"
import type { OpeningPart } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import type { Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { inputFor } from "./openingPlayer"

/* The whole opening, from the bed to the first morning, played by those who know the way. */

const played = (players: readonly string[], seed: number) => {
  let state = openingInTown(innWorld, { seed, players })
  const from = momentOf(state)
  const began: Partial<Record<OpeningPart | "out", number>> = {}
  for (let i = 0; i < 20 * 400; i += 1) {
    const { opening } = state.town!
    if (!opening) return { state, began, steps: momentOf(state) - from }
    began[state.yard ? "out" : opening.at] ??= momentOf(state) - from
    if (i % 200 === 0) expect(stateOf(state, innWorld)).not.toBeNull()
    const inputs: Inputs = Object.fromEntries(
      players.map((id, each) => [id, inputFor(state, id, each === 0)]),
    )
    state = tick(innWorld, state, inputs)
  }
  throw new Error(`It is never over: ${JSON.stringify(began)}`)
}

describe.each([[["ann"]], [["ann", "bob"]]])("the opening for %j", (all) => {
  const { state, began } = played(all, 5)

  it("goes through all of its parts, one after another", () => {
    const order = ["wakes", "seeks", "out", "pours", "lights", "title"] as const
    const times = order.map((part) => began[part]!)
    expect(times).toEqual(times.toSorted((one, other) => one - other))
  })

  it("comes to the title in less than four minutes", () => {
    const seconds = began.title! / TOWN_CONFIG.stepsPerSecond
    expect(seconds).toBeLessThan(4 * 60)
  })

  it("ends in the first morning, as for who has skipped it", () => {
    const morning = firstMorning(innWorld, { seed: 5, players: all })
    expect({ ...state, ahead: undefined }).toEqual(morning)
  })
})
