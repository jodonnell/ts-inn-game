import { expect, it } from "vitest"
import { LOOKS } from "@/src/game/render/looks"
import { COMING_BACK } from "@/src/render/comingBack"
import { LODGERS } from "@/src/render/lodgers"

it("has guests of the inn out in the street, but never who is known by name", () => {
  const known = [...Object.values(LOOKS.freed), ...Object.values(COMING_BACK)]
  for (const each of known) expect(LOOKS.guests).not.toContain(each)
  expect(new Set([...LOOKS.guests, ...known])).toEqual(new Set(LODGERS))
})
