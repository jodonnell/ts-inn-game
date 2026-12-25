/* What goes wrong on later days, by chance: see troubles.ts. */

export const TROUBLES = {
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    // Sunday. On Saturday the children leave, two rooms close and everybody checks out.
    fromDay: 2,
    /** The rain, which is weaker than the storm of the first day: see weather.ts. */
    rain: {
      /** On so many days of a hundred it rains, */
      percent: 35,
      /** from one of these times on, in minutes after midnight, */
      // 10 AM to 2 PM. Most who come in do so from 10:30 AM to 6:30 PM.
      begins: { from: 10 * 60, to: 14 * 60 },
      /** and for so many minutes. */
      lasts: { from: 4 * 60, to: 8 * 60 },
      /** For how many of those it comes up, and goes down again. */
      // 28 seconds
      fades: 45,
      /** How strong it is in between, of the 1 that the storm is. */
      strength: 0.6,
    },
    /** The power that fails in it. It is back as somebody has seen to the fuse box. */
    powerCut: {
      /** It does on so many rainy days of a hundred, */
      percent: 40,
      /** so many minutes after it has begun to rain. */
      // Once it rains as hard as it will, and an hour at least before that is over
      after: { from: 60, to: 180 },
    },
    /** The mouse that comes in by the front door. */
    mouse: {
      /** It does on so many days of a hundred, on none of which it rains, */
      percent: 20,
      /** at one of these times, in minutes after midnight. */
      // While guests are up, to see it
      comes: { from: 9 * 60, to: 18 * 60 },
    },
    /** The guest who can't be found as their taxi comes: see vanished.ts. */
    vanished: {
      /** One is on so many days of a hundred, with neither rain nor a mouse, if anybody checks out, */
      percent: 15,
      /** at one of these times, in minutes after midnight. */
      // Before most go down to check out
      comes: { from: 7 * 60 + 30, to: 8 * 60 + 30 },
      /** Up to so many minutes later, if nobody can vanish unseen at first. */
      atLatest: 60,
      /** The taxi waits for so many minutes. */
      // 77 seconds: to the far end of the hallway and back, with a look into most rooms
      waits: 120,
      /** Who misses it stays for so many more. */
      staysOn: 60,
      /** They mumble in their sleep every so many steps. */
      // 6 seconds
      mumblesEvery: 120,
    },
  },
}
