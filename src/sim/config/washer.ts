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
    nearTiles: 1.8,
    /** Until they are how far off it then runs on. */
    waryTiles: 2.8,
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
    /** After how many minutes of the clock it stops by itself. */
    // 2 and a half minutes
    lasts: 4 * 60,
    /** How many steps it takes to take it by the cord, once that is out. */
    cordSteps: 8,
    /** How fast it then follows, from how far off, and how far its cord goes. */
    // 128 px a second, so that who walks doesn't lose it
    followSpeed: 640,
    followsTiles: 1.4,
    leashTiles: 6,
    /** How likely it is to wake who sleeps behind a door that it bangs at, in percent. */
    wakes: 50,
    /** From how near guests who come by tell what to do about it. */
    passesTiles: 6,
    /** How far from its middle it keeps from walls and furniture. */
    half: 0.45,
  },
}
