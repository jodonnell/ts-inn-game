/* How big things are, how players get about, and what they can reach. */

export const PLAYERS = {
  /** Places and sizes are in whole units. */
  // 100 to a px, and 32 px to a tile
  unitsPerTile: 3200,
  /** How far a player walks in a step, in any direction. */
  // 120 px a second
  playerSpeed: 600,
  /** Running, and what comes of too much of it: see running.ts. */
  // 192 px a second for 5 seconds, and then 2.5 to catch one's breath
  running: {
    /** How far a player runs in a step, in any direction. */
    speed: 960,
    /** How many steps in all someone well rested can run. */
    steps: 100,
    /** How many steps they stand and catch their breath after that. */
    puffSteps: 50,
  },
  /**
   * A player's body is a square that reaches this far each way. It must be a
   * whole number, or places next to a wall wouldn't be.
   */
  // 16 px
  playerHalfSize: 1600,
  /**
   * How far a player can be from the nearest edge of something to use it,
   * measured from their centre. Exactly this far is near enough.
   */
  // 32 px
  reach: 3200,
  /**
   * The same for closing an open door. It is further, as nobody may stand in the
   * doorway then. All else that is in ordinary reach goes ahead of it.
   */
  // 64 px
  closeReach: 6400,
  /**
   * Where interact could both tap and clean, holding it for this many steps
   * cleans, and letting go sooner taps.
   */
  // A quarter of a second
  tapSteps: 5,
}
