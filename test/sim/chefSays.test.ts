import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { cutPower } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { idleChef, ordered, play } from "./chefsMorning"

/* What the chef says, and when: see chef.ts. */

const saidIn = (states: readonly GameState[]): LineId[] => [
  ...new Set(states.flatMap(({ chef }) => chef?.here?.says?.line ?? [])),
]
const idle = idleChef()

describe("the chef", () => {
  it("has something to say as he comes, over a coffee, and as he goes", () => {
    const { states } = play(ordered([]), 8)
    expect(saidIn(states)).toEqual(["chefComes", "chefIdle", "chefLeaves"])
  })

  it("praises his own eggs, and calls for somebody to carry them", () => {
    const { states } = play(
      ordered([
        ["eggs", 7],
        ["both", 7.5],
        ["eggs", 8.25],
      ]),
      8.2,
    )
    const said = saidIn(states)
    expect(said).toContain("chefPraisesEggs")
    expect(said).toContain("chefCalls")
  })

  it("shouts at a player who stands in his way, but not all the time", () => {
    const dirty = { ...idle, kitchen: { ...idle.kitchen!, sink: 3 } }
    // Always on his heels
    const { states } = play(dirty, 7, (state) => {
      const place = state.chef?.here?.place ?? state.players[0].place
      const players = state.players.map((each) => ({ ...each, place }))
      return { ...state, players }
    })
    const shouts = states.filter(
      ({ chef }, i) =>
        chef?.here?.says?.line === "chefWantsWay" &&
        chef.here.says.since !== states[i - 1]?.chef?.here?.says?.since,
    )
    expect(shouts.length).toBeGreaterThan(0)
    expect(shouts.length).toBeLessThan(4)
    const without = play(dirty, 7).states
    expect(saidIn(without)).not.toContain("chefWantsWay")
  })

  it("minds what comes back on a plate", () => {
    const kitchen = { ...idle.kitchen!, sink: 3 }
    const { states } = play({ ...idle, kitchen }, 7)
    expect(saidIn(states)).toContain("chefInsulted")
  })

  it("wants to know who has burnt an egg", () => {
    const [{ takes, burnsAfter }] = CONFIG.recipes.eggs.steps
    const eggs = idle.step - stepsIn(takes + burnsAfter! + 1, CONFIG)
    const { states } = play(
      { ...idle, kitchen: { ...idle.kitchen!, eggs } },
      6.6,
    )
    expect(saidIn(states)).toContain("chefFindsBurnt")
  })

  it("cooks on in the dark", () => {
    const start = ordered([["both", 7]])
    expect(saidIn(play(start, 6.5).states)).not.toContain("chefInDark")
    const dark = play(start, 6.5, (state) => cutPower(state)).states
    expect(saidIn(dark)).toContain("chefInDark")
  })
})
