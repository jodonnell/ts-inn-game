/* The washer that walks on some later days: see walkingWasher.ts. */

export const WASHER = {
  // Distances are in tiles, and speeds how far it gets in a step.
  washer: {
    /** How many steps it shakes in the closet, before it throws the door open. */
    // 3 seconds
    shakesSteps: 60,
    /** How fast it hops along. */
    // 64 px a second, slower than guests walk
    speed: 320,
    /** For how many steps it bangs at a door before it goes on to another. */
    // 3 seconds
    bangsSteps: 60,
    /** From how near a player drives it on, or has hold of it. */
    nearTiles: 1.6,
    /** How fast it shies away from them. */
    // 104 px a second, a little slower than players walk
    shySpeed: 520,
    /** How many steps one player can hold it against a wall for. */
    // 1.5 to 2.5 seconds
    holds: { from: 30, to: 50 },
    /** How far it slips away then, and how fast. */
    slipTiles: 2.5,
    slipSpeed: 900,
    /** How many steps it takes to pull its plug. */
    // 3.5 seconds, so that it takes one player a few goes
    plugSteps: 70,
    /** How far from its middle it keeps from walls and furniture. */
    half: 0.45,
  },
}
