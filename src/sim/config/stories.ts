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
    /** Sally and Lyle: see stories/sally.ts. */
    sally: {
      /** What Lyle gets more a day if players meet the offer that he has. */
      raise: 10,
      /**
       * Once he has stayed they take their breaks together, each so many percent as long as
       * hers was, and he has worked for so many minutes at least before the next.
       */
      breaks: { percent: 150, apart: 120 },
      /** For how many minutes at most he is there to get his tools, once he has left. */
      fetches: 180,
      /** Whoever has something to tell calls players who are by, so many steps apart. */
      // 12 seconds
      callsEvery: 240,
      /** He sweeps the web of Joan from then on, unless he is told not to, */
      // 1 PM
      joan: {
        sweepsFrom: 13 * 60,
        /** and she says nothing for so many days after, and takes so much longer, in percent. */
        silentFor: 2,
        slower: 150,
      },
    },
    /** The Ostranders, who come so many minutes apart: see stories/ostranders.ts. */
    ostranders: {
      apart: 12,
      /** When the first Neil phones about the second, */
      phones: 19 * 60,
      /** and when, and every how many days, they come once they are friends. */
      regulars: { comes: 14 * 60 + 30, every: 7 },
    },
    /** Dot Marsh, who drives the taxi: see stories/dot.ts. */
    dot: {
      /** The first day on which she may come if the man in the hat hasn't, */
      fromDay: 5,
      /** and until when in the morning she does. */
      until: 12 * 60,
      /** For how long she leans on the desk, and waits for help, in minutes. */
      ...{ leans: 45, waits: 180 },
      /** What it costs to have her taxi mended, */
      repair: 80,
      /** and for how many days she is gone if nobody has seen to that. */
      goneFor: 7,
      /** When she asks on her last ride what she owes, */
      asks: 19 * 60 + 30,
      /** and when, and every how many days, her niece brings somebody after it. */
      fares: { comes: 15 * 60 + 30, every: 7 },
    },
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
    /** Ida Thripp: see stories/ida.ts. */
    ida: {
      /** What she had saved, which is in her suitcase, */
      money: 120,
      /** and what a new cup costs, or whatever else she takes with her. */
      costs: 6,
      /** From when on she has that, on her second day. */
      takesFrom: 7 * 60 + 30,
      /** How long she waits in the lobby for the bus, in minutes. */
      sits: 40,
      /** When, and every how many days, she comes for as long as nobody has found it. */
      regulars: { comes: 15 * 60, every: 14 },
    },
    /** The affair: see stories/affair.ts. */
    /** When postcards come once the affair is over, in days. */
    board: { postcards: { first: 2, every: 6 } },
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
      /** What becomes of them: see affairAfter.ts. */
      after: {
        /** When Mr. Brown comes, and how much more he pays for the best room. */
        ...{ brownComes: 14 * 60 + 30, morePercent: 50 },
        /** When Helen asks about a conference on glass, and what it is worth to him. */
        ...{ helenAsks: 18 * 60 + 30, lie: 60 },
        /** Until when she sleeps in the room that he had. */
        sleepsUntil: 10 * 60,
        /** How many minutes after her, and after each other, her buyers come. */
        buyersApart: 6,
        /** How often he rings for something in his three nights, and between which times. */
        ...{ pellRings: 90, ringsFrom: 9 * 60, ringsUntil: 21 * 60 },
        /**
         * How many minutes she waits for his car keys to be given to her, and then for him to
         * be up, and how many there are between what they say to each other.
         */
        ...{ keysAsked: 45, gordonIsUp: 12, talksEvery: 25 },
        regulars: {
          /** When and every how many days one of them comes once it is over, */
          ...{ comes: 15 * 60, every: 7 },
          /** and how many days later Bianca does, once, and how late she gets up. */
          ...{ biancaAfter: 4, biancaWakes: 9 * 60 + 30 },
        },
      },
      /** By when what is left of his visit is settled, on the day after, in minutes after midnight. */
      settledBy: 22 * 60,
    },
  },
}
