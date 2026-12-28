import { NIGHT } from "@/src/outside/town/sim/numbers"
import { spotsWithin } from "@/src/outside/town/sim/nearHome"
import type { Spot, TownMap } from "@/src/outside/town/sim/place"

/** Where something of a story is in a town: in one of these places, in the first such spot there. */
export type StoryPlace = Readonly<{
  in: readonly string[]
  kinds: readonly string[]
}>

const isIn = (
  { buildings, parts }: TownMap,
  { x, y, width, height }: Spot,
  places: readonly string[],
): boolean =>
  [...buildings, ...parts].some(
    ({ id, area }) =>
      places.includes(id) &&
      x + width / 2 >= area.x &&
      x + width / 2 <= area.x + area.width &&
      y + height / 2 >= area.y &&
      y + height / 2 <= area.y + area.height,
  )

/** The spot in this town, or one like it if it has no such place. One gets there without a filter. */
export const spotIn = (map: TownMap, place: StoryPlace): Spot | undefined => {
  const near = spotsWithin(map, NIGHT.clock.most)
  const alike = near.filter(({ kind }) => place.kinds.includes(kind))
  return alike.find((spot) => isIn(map, spot, place.in)) ?? alike[0] ?? near[0]
}
