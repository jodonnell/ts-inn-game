import { expect, it } from "vitest"
import { LOOKS } from "@/src/game/render/looks"
import { ARMORER } from "@/src/render/armorer"
import { BAKER } from "@/src/render/baker"
import { COMING_BACK } from "@/src/render/comingBack"
import { LODGERS } from "@/src/render/lodgers"
import { AUGUSTE, LYLE, RAMONA, SALLY } from "@/src/render/staff"

it("has guests of the inn out in the street, but never who is known by name", () => {
  const known = [
    ...[BAKER, ARMORER, SALLY, LYLE, AUGUSTE, RAMONA],
    ...Object.values(COMING_BACK),
  ]
  for (const each of known) expect(LOOKS.guests).not.toContain(each)
  expect(new Set([...LOOKS.guests, ...known])).toEqual(new Set(LODGERS))
})
