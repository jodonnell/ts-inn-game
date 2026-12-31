import { expect, it } from "vitest"
import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import { thingOf } from "@/src/game/ui/refuge/words"
import { TRIP } from "@/src/game/ui/spotter/trip"
import { FOUND } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"

/* What the screens of the town say in this game, rather than what they say for the inn. */

it("says of each thing what it counts as in the diner, or that it is of no use there", () => {
  for (const [what, [counts, many]] of Object.entries(GOOD_FOR))
    expect(TRIP.uses[what as LootId]).toContain(
      `${many}× ${thingOf(counts).toLowerCase()}`,
    )
  const useless = TRIP.uses.silver
  for (const what of ["money", "painting", "water"] as const)
    expect(TRIP.uses[what]).toBe(useless)
  for (const what of ["bandage", "cartridges", "shotgun"] as const)
    expect(TRIP.uses[what]).not.toBe(useless)
})

it("speaks of neither money nor guests, where there are none", () => {
  const all = Object.keys(FOUND) as readonly LootId[]
  for (const what of all)
    expect(TRIP.uses[what]).toMatch(/^(?!.*(guest|\$|sell|inn\b)).+$/)
})
