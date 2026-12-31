import { TURN } from "@/src/outside/combat/sim/yard/geometry"

/* How a round of it feels, in numbers. Times are in steps, of which a second has 20. */

const TILE = 3200
const degrees = (many: number) => Math.round((many / 360) * TURN)

export const HUNT = {
  /** Whoever walks can be hit so often, less one, and still go on. */
  hearts: 2,
  /** For how long one can be outdoors, with the air in the diner bad or clean. It is a wide town. */
  // Four minutes, and six
  outdoors: { bad: 4800, clean: 7200 },
  /** When each of those who hunt comes, after the walker has gone out. With the last, all are on edge. */
  comes: { nose: 400, ears: 900, eyes: 1800 },
  /** On each later day all but the first come after so much of that. */
  sooner: 0.6,
  /** They prowl no further than this from the walker, or get closer: they have no better idea of it. */
  // Always more than one crossing
  about: 64 * TILE,
  /** So far from the walker they come, at least. */
  far: 22 * TILE,
  /** The walker may see so far: nothing nearer changes. */
  sight: 16 * TILE,
  shifts: {
    /** Not before that, */
    first: 480,
    /** only once the walker has been between the places for so long, */
    between: 24,
    /** and so long after the last time. */
    every: 840,
    /** The pilot is warned so long before it can move. */
    // Ten seconds
    warns: 200,
  },
  /** What the walker leaves behind for who smells: every so many steps, and for so long. */
  scent: {
    ...{ every: 10, lasts: 900 },
    /** So near to it who smells gets a whiff of it, */
    whiff: 6 * TILE,
    /** and once on the trail they find what goes on from it from so far. */
    follows: 15 * TILE,
    /** They leave the woods for what is so near, and no older than this. */
    ...{ bursts: 7 * TILE, fresh: 40 },
  },
  /** The drone draws who hears or sees it: from so near and so low, and again once it has moved so far. */
  bait: { heard: 12 * TILE, upTo: 400, moves: TILE / 2 },
  /** Whoever follows it knocks it down from so near. */
  hits: 1.6 * TILE,
  traps: {
    many: 40,
    /** They lie no further than this from the middle of a lane, and from where one comes out. */
    ...{ aside: 3 * TILE, clear: 9 * TILE },
    /** They shut on who is so near, hold them for so long, and are heard from so far. */
    // Two and a half seconds
    ...{ near: 0.9 * TILE, holds: 50, heard: 20 * TILE },
  },
  lock: {
    /** What is painted is read from so near. */
    reads: 2.5 * TILE,
    /** A wrong code is heard from so far, and none is taken for so long after it. */
    // Five seconds
    ...{ heard: 30 * TILE, rests: 100 },
  },
  slow: {
    /** So long after the walker has gone out it comes, and so long after it got to them. */
    ...{ comes: 700, rests: 500 },
    /** How far it goes in a step, and from how near it hurts. */
    // Some one and a half tiles in a second
    ...{ speed: 230, near: 0.9 * TILE },
    /** The walker's own heart tells them that it is no further than this, but not where. */
    // Some five seconds, for who stands still
    felt: 9 * TILE,
  },
  /** What the walker can throw down: it hides who is no further than this from it, for so long. */
  // Eight seconds. What the walker never sees otherwise shows for thirty, as it clings to that.
  smoke: { wide: 4.5 * TILE, lasts: 160, shows: 600 },
  car: {
    /** So long after the walker has gone out it comes, and so long after it was gone: at least, and more by chance. */
    // After one to two minutes, and then after another one to two
    ...{
      comes: { least: 1300, more: 1000 },
      rests: { least: 1200, more: 1000 },
    },
    /** It comes out of the trees at one of so many places, those that are nearest to the walker, */
    ends: 6,
    /** goes by crossings that are no further from them than this, if it can, */
    about: 36 * TILE,
    /** but at so many of a hundred it goes any way, as it has no better idea of where they are, */
    strays: 40,
    /** and goes about for so long before it goes out of the town. */
    // Fifty seconds, and then it has to get there
    looks: 1000,
    /** How far it goes in a step, from how near it hits, and from how far who hunts hears it. */
    // Four tiles in a second: a little more than one walks
    ...{ speed: 0.2 * TILE, near: 1.3 * TILE, heard: 20 * TILE },
    /** So far before a crossing it turns, by so much in a step at most, and so slowly. It keeps to the lane by where that is so far ahead. */
    turns: {
      ...{ from: 2.4 * TILE, most: 70, slow: 0.11 * TILE, ahead: 4 * TILE },
    },
    /** By its headlights it sees so far to each side of its way, and so far ahead. */
    sees: { near: 0, half: degrees(18), far: 16 * TILE },
    /** It gets so much surer in a step that somebody is there, right before it and as far off as it sees, and forgets so much in one without them. At a hundred it is. */
    // Between half a second and a little more than one
    sure: { near: 10, far: 4, forgets: 3 },
    /** Then it brakes for so many steps, and its lights turn after them by so much at most. */
    // After a second in all somebody gets out.
    stops: { brakes: 14, beat: 20, lights: degrees(40) },
    /** Those who get out: on both sides, or so far further back with the walker nearer than `clear`. */
    crew: {
      ...{ side: 1.7 * TILE, clear: 3.5 * TILE },
      back: [0, 1.2, 2.4, 3.6, 4.8, 6].map((tiles) => tiles * TILE),
      /** They look about for so long after they saw the walker last, each no further from there at once, */
      // Twelve seconds
      ...{ looks: 240, about: 6 * TILE },
      /** and then go back and get in from so near. */
      gets: 2.4 * TILE,
      /** After so long they go back whomever they see, and after so much more they are gone. */
      // A minute, and twenty seconds
      ...{ most: 1200, last: 400 },
    },
    /** The walker hears it from so far, and sees its light through the trees. */
    // Seven seconds before they can be in its light
    tells: 44 * TILE,
  },
  animals: {
    /** They stand no further than this from the middle of a lane. */
    ...{ many: 14, aside: 2.6 * TILE },
    /** They run for so many steps, so far in each, and then are elsewhere. */
    ...{ bolts: 70, speed: 0.35 * TILE },
    /** From how near they bolt */
    shy: { walker: 5 * TILE, hunter: 7 * TILE, car: 9 * TILE },
  },
  /** Something small that lies on the lanes. */
  parcels: { many: 12, aside: 2.4 * TILE, clear: 9 * TILE },
  /** Who hunts is called again and again by what goes on sounding. */
  calls: 30,
} as const
