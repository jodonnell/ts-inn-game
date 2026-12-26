export type { TimeRange } from "@/src/shared/sim/pace"

/**
 * How far something is heard, in tiles, as for `earshot`, and which share of it
 * comes through each shut door on the way.
 */
export type HeardFar = Readonly<{
  allTiles: number
  noneTiles: number
  throughDoor: number
}>
