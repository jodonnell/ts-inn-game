import { expect, it } from "vitest"
import { RESIDENTS } from "@/src/game/sim/residents"
import { LOOKS } from "@/src/game/render/looks"
import { RESCUED } from "@/src/outside/town/sim/place"
import { LODGERS } from "@/src/render/lodgers"

it("has who lives at the inn look as they did in the street", () => {
  // They are counted from 1.
  for (const who of RESCUED)
    expect(LODGERS[RESIDENTS[who].look - 1], who).toBe(LOOKS.freed[who])
})

it("has guests of the inn out in the street, but never who is shut in there", () => {
  const freed = Object.values(LOOKS.freed)
  for (const each of freed) expect(LOOKS.guests).not.toContain(each)
  expect(new Set([...LOOKS.guests, ...freed])).toEqual(new Set(LODGERS))
})
