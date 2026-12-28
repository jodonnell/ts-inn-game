import { describe, expect, it } from "vitest"
import { openingInTown } from "@/src/game/sim/opening"
import type { Opening } from "@/src/game/sim/state"
import { openingHudOf } from "@/src/game/ui/openingHud"
import { innWorld } from "@/src/sim/rooms"
import { withTown } from "../sim/days"

const begun = (players: readonly string[], more: Partial<Opening> = {}) => {
  const state = openingInTown(innWorld, { seed: 5, players })
  return withTown(state, { opening: { ...state.town!.opening!, ...more } })
}

describe("what is said of skipping the opening", () => {
  it("is only how, to who plays alone", () => {
    expect(openingHudOf(innWorld, begun(["ann"]), "ann")!.skip).toBe("how")
  })

  it("is who else has to ask for it, of two", () => {
    const state = begun(["ann", "bob"], { skips: ["ann"] })
    expect(openingHudOf(innWorld, state, "ann")!.skip).toBe("waits")
    expect(openingHudOf(innWorld, state, "bob")!.skip).toBe("friendAsks")
  })

  it("is nothing in any other game, or once it is over", () => {
    const state = begun(["ann"])
    const { opening: _, ...town } = state.town!
    void _
    expect(openingHudOf(innWorld, { ...state, town }, "ann")).toBeNull()
    expect(
      openingHudOf(innWorld, { ...state, town: undefined }, "ann"),
    ).toBeNull()
  })
})

it("has their eyes open only until they are awake", () => {
  expect(openingHudOf(innWorld, begun(["ann"]), "ann")!.areEyesOpening).toBe(
    true,
  )
  const awake = begun(["ann"], { at: "seeks" })
  expect(openingHudOf(innWorld, awake, "ann")!.areEyesOpening).toBe(false)
})
