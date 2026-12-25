/* What goes wrong on later days, by chance: see troubles.ts. */

export const TROUBLES = {
  /** How much room each of the good things takes up on a floor: see goods.ts. */
  goodSize: { width: 1400, height: 1200 },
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
    /** The valuer whom the bank sends: see valuer.ts. */
    valuer: {
      /** He comes on so many days of a hundred, with neither rain nor a mouse, */
      percent: 12,
      /** at one of these times, in minutes after midnight. */
      // Once players have been up for a while, and well before the evening
      comes: { from: 10 * 60, to: 15 * 60 },
      /** How far he walks in a step, in place of `guestSpeed`. */
      speed: 340,
      /** For how many steps he gets his list ready, once he has said what he is there for. */
      // 30 seconds
      waitSteps: 600,
      /** For how many he looks at each place, from so many tiles away. */
      // 5 seconds
      stopSteps: 100,
      nearTiles: 1.2,
      /** From how many tiles away he sees a good thing in the same room. */
      seesTiles: 3,
      /** For how many steps he comes along with who shows him round. */
      // 20 seconds
      shownSteps: 400,
      /** After how many minutes he has no more time, and by when he is gone in any case. */
      stays: 4 * 60,
      goneAfter: 6 * 60,
      /** How much each thing on his list adds to the mortgage of that day. */
      perGood: 10,
    },
  },
}
