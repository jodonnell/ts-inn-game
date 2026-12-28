import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  FOUND,
  GOES_WITH,
  isLookedForIn,
  LIES_ANYWHERE,
  LOOKED_FOR,
  LOOT,
  PARTS,
} from "./gives"
import type { Danger, LootId, Spot, TownMap } from "./place"
import type { Night } from "./state"

/* What lies where on each night. All of it follows from its seed. */

/** How many things lie in a spot at most, by how good it is, and how often it is empty. */
const MANY: Readonly<Record<Danger, readonly number[]>> = {
  ...{ 1: [1, 2, 2, 3], 2: [1, 2, 3, 3] },
  ...{ 3: [2, 3, 3, 4], 4: [3, 4, 4, 5] },
}

const drawLoot = (seed: number, id: string, i: number, worth: Danger) => {
  const all = LOOT.reduce((sum, each) => sum + FOUND[each].lies[worth], 0)
  let left = chance(seed, `${id} what`, i, all)
  return LOOT.find((each) => (left -= FOUND[each].lies[worth]) < 0)!
}

const SMALL = Object.keys(LOOKED_FOR) as readonly LootId[]

const isPart = (what: LootId) => PARTS.some((each) => each === what)

/** One of the small things that lie where one would look for them, or none, as mostly. */
const drawSmall = (
  map: TownMap,
  spot: Spot,
  seed: number,
  i: number,
  small: readonly LootId[],
): LootId | undefined => {
  const [right, others] = [true, false].map((is) =>
    small.filter((each) => isLookedForIn(map, spot, each) === is),
  )
  // Parts never lie where nobody would look for them.
  const wrong = others.filter((each) => !isPart(each))
  let left = chance(seed, `${spot.id} small`, i, 100)
  const found = right.find((each) => (left -= LOOKED_FOR[each]!.often) < 0)
  if (found || left >= LIES_ANYWHERE || wrong.length === 0) return found
  return wrong[chance(seed, `${spot.id} which`, i, wrong.length)]
}

/** What is in each spot. What was `always` there is gone once it is `had`, and so are parts. */
export const drawLies = (
  map: TownMap,
  seed: number,
  had: readonly LootId[] = [],
): Night["lies"] => {
  const small = SMALL.filter((each) => !isPart(each) || !had.includes(each))
  return Object.fromEntries(
    map.spots.flatMap((spot) => {
      const { id, worth, always } = spot
      const many = MANY[worth][chance(seed, `${id} many`, 0, 4)]
      const drawn = Array.from(
        { length: many },
        (_, i) =>
          drawSmall(map, spot, seed, i, small) ?? drawLoot(seed, id, i, worth),
      ).flatMap((each) => [each, GOES_WITH[each] ?? []].flat())
      // What one has come for isn't the first that one sees.
      const all = always && !had.includes(always) ? [...drawn, always] : drawn
      return all.length > 0 ? [[id, all]] : []
    }),
  )
}
