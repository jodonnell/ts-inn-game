/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Readonly<{
  /** Places and sizes are in whole units. */
  unitsPerTile: number
  /** The rules run in fixed steps, and all time is counted in them. */
  stepsPerSecond: number
}>

export const CONFIG: Config = {
  // 100 to an old map pixel, 32 px to a tile
  unitsPerTile: 3200,
  stepsPerSecond: 20,
}
