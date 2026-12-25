/* Lyle, whom the inn can hire by the day, to sweep cobwebs and repair floorboards. */

export const HANDYMAN = {
  /** He is hired in the shop from the evening of Sally's first day on: see hiring.ts. */
  handyman: {
    /** What he is paid for each day, whether he turns up or not */
    // Twice what Sally is
    perDay: 60,
    /** When he comes in if he is in time, and when he goes, in minutes after midnight */
    comes: { from: 8 * 60, to: 8 * 60 + 30 },
    /** On so many mornings out of 100 he comes late, and then at one of these times, */
    latePercent: 30,
    late: { from: 10 * 60 + 30, to: 12 * 60 + 30 },
    /** and on so many he doesn't come at all. */
    absentPercent: 20,
    /** When he lets players know of either */
    // An hour before he is due
    tellsAt: 7 * 60,
    goes: { from: 16 * 60 + 30, to: 17 * 60 + 30 },
    /** How far he walks in a step */
    // As far as a player
    speed: 600,
    /** How many times as fast as a player he sweeps a cobweb or repairs a board */
    quickness: 2,
    /** From how near he and Sally have words as they meet, in tiles, */
    meetsWithin: 4,
    /** how often out of 100 times, */
    wordsPercent: 70,
    /** how many steps are between one time and the next at least, */
    // Half a minute
    wordsApart: 600,
    /** and how many between what one says and the answer. */
    answerSteps: 6,
    /** Until when Sally gloats on the morning on which he is let go, in minutes after midnight, */
    gloatsUntil: 12 * 60,
    /** and how many steps she leaves a player in between, if one is there. */
    // 12 seconds
    gloatEvery: 240,
  },
}
