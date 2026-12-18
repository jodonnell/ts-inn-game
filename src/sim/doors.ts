import type { Config } from "./config"
import type { Player } from "./state"
import { placeOf, type Door, type Place, type Rect, type World } from "./world"

/**
 * The square of how far a place is from the nearest edge of a rectangle, or 0
 * inside it. Squares of whole units are exact, where distances would round.
 */
const squaredDistance = ({ x, y }: Place, rect: Rect) => {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width))
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height))
  return dx * dx + dy * dy
}

/** The nearest door within reach, or the first listed of equally near ones. */
export const doorInReach = (
  world: World,
  place: Place,
  config: Config,
): Door | undefined =>
  world.maps[place.map].doors
    .filter((door) => squaredDistance(place, door) <= config.reach ** 2)
    .toSorted(
      (a, b) => squaredDistance(place, a) - squaredDistance(place, b),
    )[0]

/** The player on the other side of the door. */
export const goThrough = (
  world: World,
  player: Player,
  door: Door,
): Player => ({
  ...player,
  place: placeOf(world.maps, door.to),
})
