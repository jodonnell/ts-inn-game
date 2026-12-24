/** From one time to just before another, or from so many minutes to so many. */
export type TimeRange = Readonly<{ from: number; to: number }>

/**
 * How far something is heard, in tiles, as for `earshot`, and which share of it
 * comes through each shut door on the way.
 */
export type HeardFar = Readonly<{
  allTiles: number
  noneTiles: number
  throughDoor: number
}>
