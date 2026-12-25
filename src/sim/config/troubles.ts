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
    /** The guest who gets the hiccups in the evening: see hiccups.ts. */
    hiccups: {
      /** Somebody does on so many days of a hundred, without rain or a mouse, */
      percent: 15,
      /** from one of these times on, in minutes after midnight, */
      // 9:15 to 10 PM. The first are asleep by then, and others up for hours.
      comes: { from: 21 * 60 + 15, to: 22 * 60 },
      /** or up to so many minutes later, once anybody is up to have them. */
      waits: 90,
      /** For how many minutes they have them, if nobody helps. */
      // 94 seconds
      lasts: 150,
      /** How often they hiccup, in minutes. */
      // Every 5 seconds
      every: 8,
      /** How likely each hiccup is to wake each guest who sleeps, in percent. */
      // More than half of them, if nobody helps
      wakes: 5,
      /** For how many minutes a glass of water keeps them quiet. */
      // 20 seconds
      water: 32,
      /** For how many they look all around them, once they have seen somebody creep up. */
      // 15 seconds
      wary: 24,
      /** For how many they know that somebody is there, once they have seen them. */
      // 5 seconds
      remembers: 8,
      /** From how many tiles away they see who is in front of them, */
      seesTiles: 7,
      /** and hear who runs. */
      hearsTiles: 5,
      /** For how many minutes they sit there after it is over. */
      sitsOn: 10,
    },
  },
}
