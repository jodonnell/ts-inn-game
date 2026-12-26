/* Auguste, the chef, whom the inn can hire by the day once it has a kitchen. */

export const CHEF = {
  /** What he does is in chef.ts, and how he is hired in hiring.ts. */
  chef: {
    /** What he is paid for each day, whether anybody has ordered or not */
    perDay: 45,
    /**
     * When he comes in, in minutes after midnight, and when he goes at the latest. The first
     * eggs have to be on well before the first breakfast is due.
     */
    comes: 5 * 60 + 40,
    goes: 12 * 60,
    /** How far he walks in a step */
    speed: 600,
    /** How many steps he sits over his coffee, before he goes home */
    // 20 seconds
    coffeeSteps: 400,
  },
}
