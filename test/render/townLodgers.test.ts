import { describe, expect, it } from "vitest"
import { LODGERS } from "@/src/render/lodgers"
import { CONFIG } from "@/src/sim/config"
import { STORY_LOOKS } from "@/src/sim/config/storyPeople"

/* What people from the town look like: see townLodgers.ts in src/render. */

const { looks } = CONFIG.bar.town
const all = Array.from(
  { length: looks.to - looks.from },
  (_, i) => looks.from + i,
)

describe("the looks of people from the town", () => {
  it("are there to be drawn, and nobody else's", () => {
    expect(all.length).toBeGreaterThan(3)
    for (const look of all) expect(LODGERS[look - 1]).toBeDefined()
    const others: readonly number[] = Object.values(STORY_LOOKS)
    expect(all.filter((look) => others.includes(look))).toEqual([])
    const named = Object.values(CONFIG.named).map(({ look }) => look)
    expect(all.filter((look) => named.includes(look))).toEqual([])
  })
})
