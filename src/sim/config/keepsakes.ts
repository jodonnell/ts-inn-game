/* What Priscilla Oake gives away, and wants back: see priscilla.ts. */

export const KEEPSAKES = {
  keepsakes: {
    /** What she looks like, as nobody else does: one more than `arrivals.looks` has. */
    look: 9,
    /** How wide and deep each is as it lies on a floor. */
    size: { width: 1600, height: 1400 },
    /** If nobody is there and up who could be her, somebody is for so many minutes yet. */
    waits: 120,
    /** How far apart she lays them in the hallway. */
    // 1.5 tiles
    apart: 4800,
    /** How many other guests help themselves, to one each, */
    takers: 3,
    /** the first so many minutes after she began, and each so many after the one before. */
    // 15 seconds each. The last is home before it is late.
    takenAfter: 30,
    takenEvery: 25,
    /** Nobody does any more after so many minutes. */
    takenUntil: 240,
    /** The next morning she wants it all back, from when until when, in minutes after midnight. */
    // 112 seconds. Players are up an hour before. She says when it ends: see `wantsItBack` in words/.
    wantsFrom: 7 * 60,
    wantsUntil: 10 * 60,
    /** How many steps it is from when she has said something of it to when she does again. */
    // 12 seconds
    nagsEvery: 240,
  },
}
