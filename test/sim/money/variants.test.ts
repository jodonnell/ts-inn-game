import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { extrasIn } from "@/src/sim/extras"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import { THINGS, VARIANTS } from "./variants"

describe("the variants of a game", () => {
  it("each have a name of their own", () => {
    const ids = VARIANTS.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("have each thing in the shop given to an inn that has nothing else", () => {
    const sold = [
      ...[...itemsIn(CONFIG), ...innItemsIn(CONFIG)],
      ...extrasIn(CONFIG),
    ]
    expect(THINGS.map(({ id }) => id)).toEqual(sold)
    for (const thing of sold)
      expect(VARIANTS.map(({ id }) => id)).toContain(`3 rooms, ${thing}`)
  })
})
