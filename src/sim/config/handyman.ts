/* Lyle, whom the inn can hire by the day, to sweep cobwebs and repair floorboards. */

export const HANDYMAN = {
  /** He is hired in the shop from the evening of Sally's first day on: see hiring.ts. */
  handyman: {
    /** What he is paid for each day, whether he turns up or not */
    // Twice what Sally is
    perDay: 60,
    /** When he comes in, and when he goes, in minutes after midnight */
    comes: { from: 8 * 60, to: 8 * 60 + 30 },
    goes: { from: 16 * 60 + 30, to: 17 * 60 + 30 },
    /** How far he walks in a step */
    // As far as a player
    speed: 600,
    /** How many times as fast as a player he sweeps a cobweb or repairs a board */
    quickness: 2,
  },
}
