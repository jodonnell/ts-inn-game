/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  /** How much room each of the good things takes up on a floor: see goods.ts. */
  goodSize: { width: 1400, height: 1200 },
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    fromDay: 1,
    /** And on that day none before this time, in minutes after midnight. */
    // On Saturday morning the children leave, two rooms close and everybody checks out.
    fromTime: 12 * 60,
    /** On so many days of a hundred something goes wrong. */
    some: 100,
    /** And on so many of those days a second thing does, if there is one that fits. */
    two: 100,
    /** The goose that comes back, if the front door is left open: see gooseReturns.ts. */
    goose: {
      /** It comes in once the front door has stood open for so many minutes. */
      // 38 seconds
      comesAfter: 60,
      /** Meanwhile it honks every so many minutes, */
      // 7.5 seconds
      honksEvery: 12,
      /** and after so many a player says what to do about it. */
      // 16 seconds, which leaves 22 to get there
      warnsAfter: 25,
      /** It leaves by itself so many minutes after it has come in, or in the evening. */
      // 2 minutes
      stays: 3 * 60,
    },
    /** The mouse that comes at night to a guest with rubbish: see rubbishMouse.ts. */
    rubbishMouse: {
      /**
       * It comes at one of these times, in minutes after the midnight that the day began
       * with.
       */
      // 2 to 3:30 AM of the night after it, once everybody sleeps
      comes: { from: 26 * 60, to: 27 * 60 + 30 },
      /**
       * In the evening before, that guest hears it rustle: from this time on, in minutes
       * after midnight, and every so many minutes.
       */
      // Every 28 seconds
      rustles: { from: 19 * 60, every: 45 },
      /**
       * In the morning its guest bursts out as a player passes, from one of these times
       * on, and at the other by themselves, in minutes after midnight.
       */
      bursts: { from: 6 * 60 + 30, by: 8 * 60 + 30 },
    },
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
  /** The guest who won't leave: see wontLeave.ts. */
  wontLeave: {
    /** When they give in by themselves, in minutes after midnight. */
    until: 18 * 60,
    /** Every so many minutes they shout that they stay. */
    // 38 seconds
    shoutsEvery: 60,
    /** What they are paid to go, off their bill. Players say it: see src/ui/words. */
    // Half of what a night in most rooms costs
    pays: 25,
  },
  /** The guest who can't be found as their taxi comes: see vanished.ts. */
  vanished: {
    /** They vanish up to so many minutes later, if nobody can unseen at first. */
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
  /** The plumber whom nobody has called: see plumber.ts. */
  plumber: {
    /** He is a real one so many times of a hundred. */
    realPercent: 25,
    /** Let to work, or left to himself, he goes to so many toilets, */
    toilets: 3,
    /** and works on each for so many steps. */
    // 9 seconds
    workSteps: 180,
    /** For how many days no toilet is blocked by itself after a real one, with his own. */
    soundFor: 7,
  },
  /** The valuer whom the bank sends: see valuer.ts. */
  valuer: {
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
}
