import { expect, it } from "vitest"
import { RESIDENTS } from "@/src/game/sim/residents"
import { REGULAR_IDS, REGULARS } from "@/src/game/sim/stories/regulars"
import { LOOKS } from "@/src/game/render/looks"
import { RESCUED } from "@/src/outside/town/sim/place"
import { COMING_BACK } from "@/src/render/comingBack"
import { LODGERS } from "@/src/render/lodgers"

it("has who lives at the inn look as they did in the street", () => {
  // They are counted from 1.
  for (const who of RESCUED)
    expect(LODGERS[RESIDENTS[who].look - 1], who).toBe(LOOKS.freed[who])
})

it("has whoever comes back look as themselves", () => {
  for (const who of REGULAR_IDS)
    expect(LODGERS[REGULARS[who].look - 1], who).toBe(COMING_BACK[who])
})

it("has guests of the inn out in the street, but never who is known by name", () => {
  const known = [...Object.values(LOOKS.freed), ...Object.values(COMING_BACK)]
  for (const each of known) expect(LOOKS.guests).not.toContain(each)
  expect(new Set([...LOOKS.guests, ...known])).toEqual(new Set(LODGERS))
})
