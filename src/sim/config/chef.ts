/* Auguste, the chef, whom the inn can hire by the day once it has a kitchen. */

export const CHEF = {
  /** What he does is in chef.ts, and how he is hired in hiring.ts. */
  chef: {
    /** What he is paid for each day, whether anybody has ordered or not */
    perDay: 40,
    /**
     * When he comes in, in minutes after midnight, and when he goes at the latest. The first
     * eggs have to be on well before the first breakfast is due.
     */
    comes: 5 * 60 + 40,
    goes: 12 * 60,
    /** How far he walks in a step */
    speed: 600,
    /** How many steps anything takes him that players do with a tap */
    tapSteps: 12,
    /** How many minutes before a breakfast is due */
    before: {
      /** he best puts it on its tray: it is still just hot then, and it is a long way up, */
      plates: 44,
      /** he has it ready at the latest, so that somebody can bring it, if he is in time, */
      ready: 25,
      /** and at the earliest, if there are more after it. */
      atEarliest: 70,
      /** That much earlier he has it ready if the heat lamp keeps it hot. */
      underLamp: 60,
      /** He makes it anew if it has got cold before that. */
      again: 35,
      /** So long before he begins with one he chops for it, */
      chops: 25,
      /** and so long he needs for all that he does with his hands. */
      handling: 5,
    },
    /** So many minutes before what he has made burns he takes it off, whatever for */
    savesBefore: 6,
    /** He shouts at who is in his way only once he has said nothing for so many steps */
    quietFor: 300,
    /** How many steps he sits over his coffee, before he goes home */
    // 20 seconds
    coffeeSteps: 400,
  },
}
