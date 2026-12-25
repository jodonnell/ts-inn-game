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
    /** How far from its middle it keeps from walls and furniture. */
    half: 0.45,
  },
}
