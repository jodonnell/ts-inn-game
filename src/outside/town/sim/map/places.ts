import type { Piece, Place } from "./kinds"

/* Whether something is in a place of a map, and in which. */

export const isInPiece = (
  { x, y, width, depth }: Piece,
  at: Readonly<{ x: number; y: number }>,
) => at.x >= x && at.y >= y && at.x < x + width && at.y < y + depth

/** Which of these it is there, if any. In tiles. */
export const placeAt = (
  places: readonly Place[],
  at: Readonly<{ x: number; y: number }>,
) => places.find(({ area }) => isInPiece(area, at))
