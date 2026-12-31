import type { Night } from "./state"
import { PARTS } from "./gives"
import type { LootId } from "./place"

/*
 * One can go out more than once a day. What somebody has done out there stays so until the next
 * morning: what is searched and taken, what fell and still lies there, the pump, and the fuel in cars.
 */

/** What a trip leaves for the next one of that day. */
export type Left = Pick<Night, "lies" | "uncovered" | "drops" | "pump" | "cars">

/**
 * What lies there without the parts that the inn has by now. Where somebody has seen one it stays,
 * as all does that was uncovered.
 */
const withoutParts = (
  { lies, uncovered }: Left,
  had: readonly LootId[],
): Night["lies"] => {
  const gone = PARTS.filter((each) => had.includes(each))
  if (gone.length === 0) return lies
  return Object.fromEntries(
    Object.entries(lies).map(([spot, all]) => [
      spot,
      all.filter(
        (what, i) =>
          i < (uncovered[spot]?.shown ?? 0) ||
          !gone.some((each) => each === what),
      ),
    ]),
  )
}

/** What of it there is as another trip begins, with these brought home already. */
export const foundAgain = (
  left: Left,
  had: readonly LootId[] = [],
): Pick<Night, "lies" | "uncovered" | "drops" | "pump"> => {
  const { uncovered, drops, pump } = left
  return {
    ...{ lies: withoutParts(left, had), uncovered },
    // By other names than those who fall on this trip have.
    ...(drops && {
      drops: Object.fromEntries(
        Object.values(drops).map((each, i) => [`before-${i}`, each]),
      ),
    }),
    ...(pump && { pump }),
  }
}
