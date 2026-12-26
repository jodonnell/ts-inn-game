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
    /** For how many minutes anybody of one who is no guest tries to get where they go. */
    latest: 90,
    /** Who phones tries so often, so many minutes apart, and never later than that. */
    calls: { tries: 3, again: 20, until: 22 * 60 },
    /** The affair: see stories/affair.ts. */
    affair: {
      /** What Gordon Pell pays, */
      pay: {
        /** for a bad memory, */
        silence: 20,
        /** and for an earring that he says is his. */
        earring: 10,
        tip: 40,
      },
      /** When Bianca comes, for how long she asks at the desk, and how long she stays up there. */
      bianca: {
        ...{ comes: 19 * 60, asks: 4, stays: 120, within: 180 },
        /** How long she waits out front on the second visit, before she goes in, */
        front: 45,
        /** how long each time that she is asked to, and how often she lets herself be. */
        ...{ waits: 60, mostWaits: 3 },
      },
      /** When Helen comes on the day of that, and until when she sits in the lobby. */
      helen: {
        ...{ comes: 16 * 60 + 30, until: 22 * 60 },
        /** The next morning she gets up then, long after him. */
        wakes: 9 * 60,
        /** What she doesn't know by then stays a secret, and by then that visit is over. */
        ...{ knowsBy: 5 * 60, over: 12 * 60 },
      },
      jonesWakes: 6 * 60 + 30,
      /** How near one sleeps, in tiles, whom she wakes as she sees him. */
      wakesTiles: 28,
      /** How many minutes he stands at the desk for his money. */
      gordonAsks: 45,
      /** Until when he sleeps in the lobby, once she has. */
      settee: { until: 8 * 60 },
      /** By when what is left of his visit is settled, on the day after, in minutes after midnight. */
      settledBy: 22 * 60,
    },
  },
}
