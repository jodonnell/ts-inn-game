import { isAtSpot } from "./searching"
import type { TownMap } from "./place"
import type { Errand } from "./state"
import type { Street } from "./stepStreet"

/*
 * What somebody of the inn would like to have taken to a place in the town, and left there. Who
 * wants that, and what comes of it, is up to the game at the inn.
 */

/** What a player can leave where they are, before all else that E does there, or null. */
export const errandBeside = (
  map: TownMap,
  { yard, night }: Street,
  id: string,
): Errand | null => {
  const own = yard.fighters[id]
  if (!own || !night.errands || night.searches[id]) return null
  return (
    night.errands.find(({ what, spot, leftAt }) => {
      const there = map.spots.find((each) => each.id === spot)
      return (
        leftAt === undefined &&
        there !== undefined &&
        night.packs[id]?.some((each) => each.what === what) &&
        isAtSpot(map, own, there)
      )
    }) ?? null
  )
}
