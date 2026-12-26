import { expect, it } from "vitest"
import { LOOKS } from "@/src/game/render/looks"
import { LODGERS } from "@/src/render/lodgers"
import { BAKER_LOOK } from "@/src/game/sim/home"

it("has the baker look at the inn as they do in the street", () => {
  // They are counted from 1.
  expect(LODGERS[BAKER_LOOK - 1]).toBe(LOOKS.freed)
})

it("has guests of the inn out in the street, but never the baker", () => {
  expect(LOOKS.guests).not.toContain(LOOKS.freed)
  expect(new Set([...LOOKS.guests, LOOKS.freed])).toEqual(new Set(LODGERS))
})
