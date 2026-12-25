/* Those who nap in the lobby on a later day, and pay for silence: see naps.ts. */

export const NAPS = {
  naps: {
    /** They come on so many days of a hundred, on which nothing else goes wrong, */
    percent: 15,
    /** at one of these times, in minutes after midnight. */
    // 1 to 4 PM, as others ring the phone and come in from the street
    comes: { from: 13 * 60, to: 16 * 60 },
    /** How many there are, if there is room on the floor for so many. */
    count: 12,
    /** How many steps after the one before them each comes in, and how far they walk in one. */
    // 0.4 seconds
    apart: 8,
    speed: 300,
    /** So many minutes after the first has come in all are asleep, */
    // 16 seconds
    settles: 25,
    /** and they nap for so many. */
    // 38 seconds
    lasts: 60,
    /** So many minutes into that at the latest the phone rings. */
    phoneAt: 15,
    /** How far around the middle of a mat its sleeper is trodden on, in tiles. */
    treadsWithin: 0.3,
    /** Of a hundred steps in which a player runs in the lobby, so many wake somebody. */
    // About one a second
    runPercent: 5,
    /** What rings goes on waking them once in so many steps. */
    // 2.5 seconds
    ringsEvery: 50,
    /** How many wake from each noise: any of these. */
    wakes: {
      run: { from: 1, to: 2 },
      door: { from: 1, to: 3 },
      phone: { from: 1, to: 4 },
      bell: { from: 1, to: 4 },
      shout: { from: 1, to: 4 },
    },
    /** Who was woken nods off again after so many minutes. */
    // 13 seconds
    dozesAfter: 20,
    /** What each pays who is asleep at the end. */
    pays: 8,
  },
}
