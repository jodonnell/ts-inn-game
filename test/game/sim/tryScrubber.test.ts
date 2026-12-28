import { expect, it, describe } from "vitest"
import { isOnBattery, isScrubbing } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { hasStep } from "@/src/game/sim/scrubber"
import { SCRUBBER_TRIALS } from "@/src/game/sim/tryScrubber"
import type { WholeState } from "@/src/game/sim/state"
import { isPowerOut } from "@/src/sim/power"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { after, until } from "./days"

/* The game that begins beside the scrubber, with all that makes it better. */

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const holds = { ...NO_INPUT, interactHeld: true }
const { stages } = config.projects.scrubber

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  const begins = SCRUBBER_TRIALS["town-scrubber"](innWorld, {
    ...{ seed: 5, players },
  })
  /** The state once a step is built by one of them, who doesn't move. */
  const build = (state: WholeState, by: string) => {
    const { stage } = state.projects!.scrubber
    return until(
      after(state, 1, { [by]: press }),
      ({ projects }) => projects!.scrubber?.stage !== stage,
      { [by]: holds },
      // And whoever begins has to put away what is in their hands
      2 * stages[stage].workSteps,
    )
  }

  it("has each of them build all three steps from where they stand", () => {
    expect(stateOf(begins, innWorld)).not.toBeNull()
    const [one, other] = [players[0], players.at(-1)!]
    const first = after(build(begins, one), 1)
    expect(first.projects!.scrubber.stage).toBe(1)
    const second = after(build(first, other), 1)
    expect(second.projects!.scrubber.stage).toBe(2)
    const all = build(second, one)
    expect(hasStep(all, "seal")).toBe(true)
    expect(all.projects).not.toHaveProperty("scrubber")
    expect(all.town!.chest).toEqual([])
    expect(stateOf(all, innWorld)).toBe(all)
    // There is time enough for all of it before the generator runs dry.
    expect(isPowerOut(all)).toBe(false)
  })

  it("has the generator run dry in some minutes, so that the battery is seen at work", () => {
    const second = after(
      build(after(build(begins, players[0]), 1), players[0]),
      1,
    )
    const dark = until(second, isPowerOut, {}, 5 * 60 * config.stepsPerSecond)
    expect(isOnBattery(dark)).toBe(true)
    expect(isScrubbing(dark)).toBe(true)
    expect(dark.town!.stock.fuel).toBeGreaterThan(0)
  })
})
