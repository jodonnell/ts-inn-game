import { expect, it } from "vitest"
import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import { NAMES } from "@/src/game/sim/spotter/places"
import { thingOf } from "@/src/game/ui/refuge/words"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"
import { FOUND } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { TRIP } from "@/src/game/ui/spotter/trip"
import { arrowTo, saidText } from "@/src/game/ui/spotter/words"

const here = { x: 100_000, y: 100_000 }
const by = (x: number, y: number) => ({ x: here.x + x, y: here.y + y })

it("points to where it is on the screen, which is turned by an eighth", () => {
  expect(arrowTo(here, by(9000, -9000))).toBe("→")
  expect(arrowTo(here, by(9000, 9000))).toBe("↓")
  expect(arrowTo(here, by(-9000, 9000))).toBe("←")
  expect(arrowTo(here, by(-9000, -9000))).toBe("↑")
  expect(arrowTo(here, by(9000, 0))).toBe("↘")
})

it("says what there is, and where", () => {
  const says = { line: "found", what: "medicine", block: 1 } as const
  const text = saidText({ ...says, at: by(9000, -9000) }, here)
  expect(text).toContain("Medicine")
  expect(text).toContain(NAMES.station)
  expect(text).toContain("→")
})

it("calls each place what the pilot's map calls it", () => {
  for (const [block, { id }] of BLOCKS.entries()) {
    const text = saidText({ line: "goes", block }, here)
    expect(text.toUpperCase()).toContain(NAMES[id])
  }
})

it("warns of what only the drone sees", () => {
  for (const line of ["trap", "slow"] as const)
    expect(saidText({ line, at: by(9000, -9000) }, here)).toContain("→")
})

it("says that one is near, but not what they hunt by", () => {
  const text = saidText({ line: "near", at: by(9000, -9000) }, here)
  expect(text).toContain("close")
  expect(text).toContain("→")
  expect(text).not.toMatch(/see|hear|smell|scent|walk|run/i)
})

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
