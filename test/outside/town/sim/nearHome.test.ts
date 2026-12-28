import { expect, it } from "vitest"
import { LOOKED_FOR, outdoorsFor } from "@/src/outside/town/sim/gives"
import { smallThingsWithin } from "@/src/outside/town/sim/nearHome"
import { TOWN } from "@/src/outside/town/sim/theMap"

/* Which small things lie so near to the inn that one gets there and back. */

it("knows none that is too far, and more the longer one can be outdoors", () => {
  expect(smallThingsWithin(TOWN, 0)).toEqual([])
  const now = smallThingsWithin(TOWN, outdoorsFor([]))
  const later = smallThingsWithin(TOWN, 100 * outdoorsFor([]))
  expect(now.length).toBeGreaterThanOrEqual(3)
  expect(later).toEqual(expect.arrayContaining([...now]))
  expect(later.toSorted()).toEqual(Object.keys(LOOKED_FOR).toSorted())
})

it("takes nothing for near that is behind a wall or a fence", () => {
  const { home } = TOWN
  // Nobody can walk anywhere
  const all = { ...TOWN.size, x: 0, y: 0, kind: "wall" }
  const shut = { ...TOWN, home, things: [all] } as unknown as typeof TOWN
  expect(smallThingsWithin(shut, 100 * outdoorsFor([]))).toEqual([])
})
