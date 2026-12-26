import { UNITS_PER_TILE } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"

/*
 * The inn in 3D, as three.js has it. One tile is one unit: x is the map's x
 * (east), z is its y (south), and y is the height above the floor.
 */

export type SpacePoint = Readonly<{ x: number; y: number; z: number }>

/** A spot on a map in 3D, so many tiles above the floor. */
export const toSpace = (
  { x, y }: Point,
  height = 0,
  config: Readonly<{ unitsPerTile: number }> = { unitsPerTile: UNITS_PER_TILE },
): SpacePoint => ({
  x: x / config.unitsPerTile,
  y: height,
  z: y / config.unitsPerTile,
})
