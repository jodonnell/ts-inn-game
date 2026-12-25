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
    /** The guest who gets up asleep, in the night after the day. */
    sleepwalk: {
      /** They do on so many days of a hundred, on none of which there is any of the above, */
      percent: 15,
      /** at one of these times, in minutes after midnight. */
      // 1:45 to 2:15 AM, so that it is over before the next day begins
      comes: { from: 25 * 60 + 45, to: 26 * 60 + 15 },
    },
  },
  /** How somebody gets about who walks in their sleep: see sleepwalking.ts. */
  sleepwalk: {
    /** How far they walk in a step, in place of `guestSpeed`. */
    // 60 px a second, half of what a player walks
    speed: 300,
    /** From how near they follow a player, and how near they keep to them, in tiles. */
    followTiles: 3,
    besideTiles: 1,
    /** From how near they find their own door, if it is open and somebody is beside them. */
    homeTiles: 2.5,
    /** From how near it wakes them if a player runs, or shuts a door. */
    hearTiles: 4,
    /** How many steps it takes them to open a door that is shut, */
    // 10 seconds: a player gets there from their bed in about 20 after they got up
    trySteps: 200,
    /** how many they lie in a bed until they are found there, */
    // 3 seconds
    lieSteps: 60,
    /** and how many they look around for once they are awake. */
    wakeSteps: 50,
    /** How many steps there are from one thing they mumble to the next. */
    mumbleEvery: 100,
  },
}
