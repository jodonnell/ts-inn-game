import { HOUSES } from "./houses"
import type { Danger, HouseId, Piece, Place, PlaceId } from "./kinds"

/* The places of the town: where each is, and how dangerous. The first that fits counts. */

const inHouse = (
  id: HouseId & PlaceId,
  danger: Danger,
  x: number,
  y: number,
): Place => {
  const { width, depth, ...corner } = HOUSES.find((house) => house.id === id)!
  const area = { x: corner.x, y: corner.y, width, depth }
  return { id, area, danger, at: { x, y } }
}
const outside = (
  id: PlaceId,
  danger: Danger,
  [x, y, width, depth]: readonly [number, number, number, number],
  [atX, atY]: readonly [number, number],
): Place => ({
  ...{ id, danger, area: { x, y, width, depth } },
  at: { x: atX, y: atY },
})

export const PLACES: readonly Place[] = [
  outside("inn", 0, [84, 66, 16, 14], [92, 79.5]),
  inHouse("bakery", 1, 61, 61),
  inHouse("chemist", 1, 72, 76),
  inHouse("wash", 1, 79, 60),
  inHouse("undertaker", 2, 88, 60),
  inHouse("hardware", 1, 45.5, 56),
  inHouse("church", 2, 30.5, 71),
  inHouse("school", 2, 27, 41),
  inHouse("cinema", 2, 70, 43.5),
  inHouse("petrol", 2, 118.5, 74),
  inHouse("station", 3, 62, 15),
  inHouse("hotel", 4, 27.5, 14),
  outside("fair", 3, [84, 3, 40, 20], [98.5, 19.5]),
  outside("station", 3, [44, 2, 40, 21], [57.6, 21]),
  outside("hotel", 4, [12, 5, 36, 18], [27.5, 21]),
  outside("square", 1, [40, 62, 24, 25], [49, 74.6]),
  outside("park", 1, [42, 87, 24, 12], [54, 94]),
  outside("lido", 1, [68, 86, 36, 13], [81, 97]),
  outside("petrol", 2, [104, 78, 20, 21], [114, 82]),
  outside("cemetery", 2, [18, 83, 22, 16], [28.5, 92]),
  outside("innStreet", 0, [64, 78, 40, 9], [84, 82]),
  outside("lane", 1, [64, 62, 40, 16], [80, 64.5]),
  outside("school", 2, [18, 43, 22, 21], [26, 52]),
  outside("longStreet", 1, [46, 31, 12, 32], [51.5, 46]),
  outside("row", 1, [56, 32, 48, 21], [75, 49]),
  outside("fairLane", 2, [104, 31, 20, 47], [106.5, 45]),
  outside("church", 2, [18, 62, 22, 21], [32, 79.5]),
  outside("churchLane", 2, [12, 31, 28, 68], [15, 57]),
  outside("avenue", 3, [12, 22, 112, 10], [50.5, 27]),
  outside("towpath", 2, [12, 98, 112, 6], [58, 101]),
]

export const isInPiece = (
  { x, y, width, depth }: Piece,
  at: Readonly<{ x: number; y: number }>,
) => at.x >= x && at.y >= y && at.x < x + width && at.y < y + depth

/** Which of these it is there, if any. In tiles. */
export const placeAt = (
  places: readonly Place[],
  at: Readonly<{ x: number; y: number }>,
) => places.find(({ area }) => isInPiece(area, at))
