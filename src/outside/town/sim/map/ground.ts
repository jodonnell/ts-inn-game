import type { GroundKind, Piece } from "./kinds"
import { EXTENT } from "./lakeside"
import { LAKESIDE } from "./oldLakeside"

/* What one walks on. Each lies over those before it, and all is grass otherwise. */

/** How large the map is, in tiles. */
export const SIZE = {
  width: EXTENT.width,
  depth: LAKESIDE.lakeside.y + EXTENT.depth,
}

export type Ground = Piece & Readonly<{ is: GroundKind }>

const on = (
  is: GroundKind,
  x: number,
  y: number,
  width: number,
  depth: number,
): Ground => ({ is, x, y, width, depth })

export const GROUND: readonly Ground[] = [
  // The wide streets, with a pavement on each side
  on("slabs", 12, 22.6, 112, 9.4),
  on("asphalt", 12, 24.4, 112, 5.6),
  on("slabs", 48, 31, 8, 32),
  on("slabs", 104, 31, 8, 47),
  on("asphalt", 105.4, 30, 5.2, 48),
  on("asphalt", 49.4, 30, 5.2, 33),
  // The old ones
  on("cobbles", 56, 45, 48, 8),
  on("cobbles", 64, 62, 40, 5),
  on("cobbles", 78, 67, 6, 11),
  on("slabs", 100, 67, 4, 11),
  on("cobbles", 12, 31, 6, 70),
  on("cobbles", 18, 77, 22, 6),
  on("slabs", 18, 43, 30, 6),
  on("slabs", 40, 62, 24, 25),
  on("cobbles", 42, 64, 20, 21),
  on("cobbles", 64, 78, 60, 8),
  on("slabs", 64, 78, 40, 1.4),
  on("slabs", 55, 31, 3, 14),
  // The square's middle, round the fountain
  on("slabs", 47, 69, 10, 10),
  // Open places
  on("asphalt", 18, 49, 18, 13),
  on("asphalt", 78, 32, 13, 13),
  on("slabs", 14, 19, 34, 3.6),
  on("cobbles", 41, 5, 7, 18),
  on("slabs", 44, 5, 39, 4),
  on("cobbles", 48, 19, 36, 4),
  on("gravel", 12, 0, 74, 5),
  on("earth", 84, 3, 38, 20),
  on("boards", 88, 6, 10, 4),
  on("asphalt", 104, 78, 20, 20),
  on("slabs", 113, 76, 11, 2),
  on("slabs", 68, 87, 30, 12),
  on("slabs", 38, 64, 3, 13),
  on("gravel", 27, 85, 3, 14),
  on("gravel", 18, 91, 22, 2.4),
  on("gravel", 52, 87, 4, 12),
  on("gravel", 42, 92, 24, 3),
  on("slabs", 50, 90, 8, 7),
  on("gravel", 98, 86, 6, 13),
  on("earth", 112, 42, 12, 3),
  on("gravel", 116, 42, 2.4, 8),
  on("earth", 93, 53, 10, 9),
  ...LAKESIDE.ground,
]
