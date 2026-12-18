/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Readonly<{
  /** Places and sizes are in whole units. */
  unitsPerTile: number
  /** The rules run in fixed steps, and all time is counted in them. */
  stepsPerSecond: number
  /** How far a player walks in a step, in any direction. */
  playerSpeed: number
  /**
   * A player's body is a square that reaches this far each way. It must be a
   * whole number, or places next to a wall wouldn't be.
   */
  playerHalfSize: number
  /**
   * How far a player can be from the nearest edge of something to use it,
   * measured from their centre. Exactly this far is near enough.
   */
  reach: number
  /** How many steps one person takes to clean a patch of mud. */
  mudWorkSteps: number
  /**
   * Where interact could both tap and clean, holding it for this many steps
   * cleans, and letting go sooner taps.
   */
  tapSteps: number
  /** How wide and how tall a guest is to reach, up from their feet. */
  guestSize: number
  /** What a guest pays for a room. The words in src/ui/words.ts name it too. */
  roomPrice: number
}>

export const CONFIG: Config = {
  // 100 to an old map pixel, 32 px to a tile
  unitsPerTile: 3200,
  stepsPerSecond: 20,
  // The old game's 120 px a second
  playerSpeed: 600,
  // 16 px
  playerHalfSize: 1600,
  // 32 px
  reach: 3200,
  // 2 seconds
  mudWorkSteps: 40,
  // A quarter of a second
  tapSteps: 5,
  // 32 px
  guestSize: 3200,
  roomPrice: 50,
}
