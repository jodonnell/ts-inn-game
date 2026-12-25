/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    // Sunday. On Saturday the children leave, two rooms close and everybody checks out.
    fromDay: 2,
    /**
     * On so many days of a hundred something goes wrong, from the first of them on. With
     * each day after it that `rises`, up to the `most` it can be.
     */
    some: { first: 55, rises: 5, most: 90 },
    /** And on so many of those days a second thing does, if there is one that fits. */
    two: { first: 30, rises: 5, most: 60 },
    /** The coffee that guests envy each other: see envy.ts. */
    envy: {
      /**
       * One rings for the first as soon as somebody next door is up to smell it, but not
       * after this.
       */
      until: 19 * 60,
      /** A coffee is smelled as far as this from door to door, in tiles, */
      // As far as the second door on the same side of the hallway
      smellTiles: 18,
      /** and so many minutes later who smells it rings, */
      // 3 to 28 seconds: time to put down what one had for the last one
      rings: { from: 5, to: 45 },
      /** until so many have in a row. */
      inRow: 3,
    },
    /** The guest who gets the hiccups in the evening: see hiccups.ts. */
    hiccups: {
      /** They wait for up to so many minutes until anybody is up to have them. */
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
    /** Kevin Strand, who sells alarm clocks: see alarms.ts. */
    alarms: {
      /**
       * When his eleven clocks go off, in minutes after the midnight before he came, one
       * after another. So those of the next morning are after that of the night. The last is that
       * of the clock that he leaves behind.
       */
      // While players can be up: until midnight, and from 6 AM
      hours: [
        { from: 17 * 60, to: 17 * 60 + 40 },
        { from: 19 * 60, to: 19 * 60 + 40 },
        { from: 20 * 60 + 15, to: 20 * 60 + 45 },
        { from: 21 * 60 + 15, to: 21 * 60 + 45 },
        { from: 22 * 60 + 10, to: 22 * 60 + 30 },
        { from: 22 * 60 + 35, to: 22 * 60 + 55 },
        { from: 30 * 60 + 15, to: 30 * 60 + 30 },
        { from: 30 * 60 + 45, to: 31 * 60 },
        { from: 31 * 60 + 5, to: 31 * 60 + 15 },
        { from: 31 * 60 + 30, to: 31 * 60 + 45 },
        { from: 36 * 60, to: 37 * 60 },
      ],
      /** How many of them stand in his room. */
      inRoom: 4,
      /** How wide and deep each is. */
      size: 1600,
      /** For how many minutes one rings if nobody silences it, */
      // 35 seconds
      ringsFor: 56,
      /** and after how many it wakes who sleeps within so many tiles. */
      // 15 seconds, in which players walk the whole hallway
      wakesAfter: 24,
      wakesWithin: 12,
      /** How far they are heard by players: see `heardFar` in hearing.ts. */
      heard: { allTiles: 4, noneTiles: 45, throughDoor: 0.6 },
    },
  },
}
