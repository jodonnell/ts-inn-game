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
  /** A guest's bed that has broken, and the spare one for it: see brokenBed.ts. */
  brokenBed: {
    /** If nobody is in bed at midnight, it breaks up to so many minutes later. */
    // Until 3 AM
    waits: 180,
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
  /** The guest who takes things of the inn to their room: see thief.ts. */
  thief: {
    /** They go for one between these times, in minutes after midnight, */
    hours: { from: 8 * 60, to: 22 * 60 },
    /** again after one of so many minutes, */
    // 19 to 38 seconds
    every: { from: 30, to: 60 },
    /** and not if they are to go out within so many. */
    lasts: 60,
    /** They want no more than so many of each. */
    most: { towel: 3, mug: 2, sheets: 1 },
    /** What it costs to buy another of what they leave with. */
    // $41 at most: nearly a night in a room
    price: { towel: 6, mug: 4, sheets: 15 },
  },
  /** The shoe that somebody has left, who rings about it: see shoe.ts. */
  shoe: {
    /** They ring up to so often, so many minutes after nobody heard them out, */
    tries: 3,
    again: 20,
    /** and never from then on. */
    until: 16 * 60,
    /** They come by so many minutes after somebody has heard them out, */
    // A minute and a half
    comesAfter: 150,
    /** and wait for so many, or so many more if they are asked to. */
    waits: 60,
    waitsLonger: 45,
    /** What they pay for it. */
    tip: 10,
  },
}
