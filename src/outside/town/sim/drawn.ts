import { chance } from "@/src/outside/combat/sim/yard/chance"
import { FOUND, GOES_WITH, LOOT } from "./gives"
import type { Danger, LootId, TownMap } from "./place"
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

/** What is in each spot. What was `always` there is gone once it is `had`. */
export const drawLies = (
  { spots }: TownMap,
  seed: number,
  had: readonly LootId[] = [],
): Night["lies"] =>
  Object.fromEntries(
    spots.flatMap(({ id, worth, always }) => {
      const many = MANY[worth][chance(seed, `${id} many`, 0, 4)]
      const drawn = Array.from({ length: many }, (_, i) =>
        drawLoot(seed, id, i, worth),
      ).flatMap((each) => [each, GOES_WITH[each] ?? []].flat())
      // What one has come for isn't the first that one sees.
      const all = always && !had.includes(always) ? [...drawn, always] : drawn
      return all.length > 0 ? [[id, all]] : []
    }),
  )
