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
    /** The bed that breaks at midnight: see brokenBed.ts. */
    brokenBed: {
      /** It does on so many days of a hundred, on which nothing else goes wrong. */
      percent: 15,
      /** If nobody is in bed by then, it does as soon as somebody is, until then. */
      // 3 AM, in minutes after the midnight that the day began with
      atLatest: 27 * 60,
    },
  },
  /** A guest's bed that has broken, and the spare one for it: see brokenBed.ts. */
  brokenBed: {
    /** After so many minutes with no other bed, its guest takes the manager's, */
    // 75 seconds. Alone it takes about half of that to drag one to the far end.
    lasts: 120,
    /** or after so many while somebody has hold of the spare one. */
    atMost: 180,
    /** Who has another within so many minutes is pleased. */
    soon: 75,
    /** They shout of it again after so many steps. */
    // 9 seconds
    shoutEvery: 180,
    /** How wide and deep the spare one is to those who take hold of it. */
    size: 3200,
    /** How far who holds it can be from its middle, and up to where it stays put. */
    // 1.6 and 1.1 tiles
    grip: 5120,
    slack: 3520,
    /** How far it is moved in a step at most. */
    follows: 900,
    /** How far who drags it alone walks in a step, by which two carry it as they walk. */
    // Two fifths of that
    dragSpeed: 240,
    /** It is put up from so far to the broken one. */
    // 2.5 tiles, past the nightstands
    fits: 8000,
    /** Who sleeps behind a door within so many tiles of it can wake as one drags it, */
    heardFrom: 3,
    /** in each step with such a chance, in percent. */
    // One in three or so who are passed do
    wakes: 1,
  },
}
