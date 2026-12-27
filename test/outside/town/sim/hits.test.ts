import { describe, expect, it } from "vitest"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { NO_INPUT } from "@/src/shared/sim/input"
import { played, street, withFighter } from "./field"

describe("who goes out", () => {
  const down = { hearts: 0, down: { since: 0, helped: 0 } }

  it("can take one hit, whatever they have eaten and take along", () => {
    expect(street().yard.fighters.ann.hearts).toBe(1)
  })

  it("has no more than that after somebody has helped them up", () => {
    const two = withFighter(street(["ann", "bob"]), down)
    const { x, y } = two.yard.fighters.ann
    const helps = { bob: { ...NO_INPUT, interactHeld: true } }
    const after = played(
      withFighter(two, { x, y }, "bob"),
      YARD.fighter.helpSteps + 1,
      helps,
    ).at(-1)!
    expect(after.yard.fighters.ann.down).toBeUndefined()
    expect(after.yard.fighters.ann.hearts).toBe(1)
  })
})
