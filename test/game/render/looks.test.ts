import { expect, it } from "vitest"
import { BAKER_LOOK } from "@/src/game/sim/home"
import { LOOKS } from "@/src/game/render/looks"
import { LODGERS } from "@/src/render/lodgers"

it("has the baker look at the inn as they do in the street", () => {
  // They are counted from 1.
  expect(LODGERS[BAKER_LOOK - 1]).toBe(LOOKS.freed.baker)
})

it("has guests of the inn out in the street, but never who is shut in there", () => {
  const freed = Object.values(LOOKS.freed)
  for (const each of freed) expect(LOOKS.guests).not.toContain(each)
  expect(new Set([...LOOKS.guests, ...freed])).toEqual(new Set(LODGERS))
})
