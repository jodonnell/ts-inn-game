/*
 * The stories that go on over many days: see src/sim/stories/. When each of their beats may
 * come is in its entry in the list there.
 */

export const STORIES = {
  stories: {
    /** The first day on which any may begin, counted from the first of the game, which is 0. */
    fromDay: 2,
    /** How many are open at a time, */
    mostOpen: 3,
    /** for how many days a beat waits for what it needs, before it goes without, */
    waits: 7,
    /** and on how many days in a row there is one at most. */
    inARow: 2,
    /** When a beat of the day before is over, in minutes after midnight. */
    over: 12 * 60,
    /** For how many minutes anybody of one who is no guest tries to get where they go. */
    latest: 90,
    /** The bank: see stories/bank.ts. */
    bank: {
      /** The first day on which Prudence Tull may come, */
      fromDay: 7,
      /** when she reads from her draft, */
      reads: 19 * 60,
      /** and for how long she tries to get a seat for it in the lobby, */
      goesDownFor: 20,
      /** how many days after the letter that tells of him the director comes, */
      comesIn: 2,
      /** when he asks about the file, and when he gives up, */
      ...{ asks: 19 * 60, leaves: 22 * 60 + 30 },
      /** and what he pays for a name. */
      pays: 200,
      /** After so many days her novel is stuck. */
      stuckAfter: 2,
    },
  },
}
