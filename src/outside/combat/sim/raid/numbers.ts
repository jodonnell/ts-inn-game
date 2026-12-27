import { TURN } from "../yard/geometry"

/*
 * How going out feels, in numbers: see docs/raid.md for what each does. As in the yard, all
 * that takes time is in steps, of which a second has 20, and all that is far in units, of
 * which a tile has 3200. Of a whole turn there are 4096 parts.
 */

const TILE = 3200
const degrees = (many: number) => Math.round((many / 360) * TURN)

export const RAID = {
  sight: {
    /** So far around them one sees in any case, */
    near: 2.2 * TILE,
    /** and before them so far to each side, and so far away. */
    half: degrees(50),
    far: 11 * TILE,
    /** The same for who has stood still for long enough. */
    careful: { half: degrees(30), far: 15.5 * TILE },
    /** Standing still counts from then on, and has all of its effect after so long. */
    ...{ stillAfter: 6, stillFor: 14 },
  },
  /** How far something is heard with nothing in between. */
  noises: {
    ...{ walk: 1.8 * TILE, run: 8.5 * TILE, roll: 4 * TILE },
    ...{ shot: 18 * TILE, shotgun: 27 * TILE, nailer: 3.5 * TILE },
    knife: TILE,
    /** Somebody calls for the manager. */
    call: 14 * TILE,
  },
  /**
   * A pull of the trigger that came too early still counts for so many steps: for more than a
   * pistol takes until the next shot, and than it takes to have another weapon in hand.
   */
  hands: { wanted: 6 },
  /**
   * How many rounds the pistol holds, and with how many anybody goes out at least. There are
   * only those and the ones that are found: see ROUNDS in town/sim/gives.ts.
   */
  pistol: { holds: 5, starts: 5 },
  /** What there is to fight with besides the pistol. Ranges and noises are far from those of the pistol. */
  arms: {
    /** Until another one is ready in one's hands. */
    change: 5,
    shotgun: {
      /** How many rounds are in it, how soon it shoots again, and how long it takes to load. */
      ...{ holds: 2, every: 11, reload: 36 },
      /** How many fly at once, how far to either side, and how far. */
      ...{ pellets: 7, spread: degrees(12), range: 6.5 * TILE },
      /** How far they push, in percent of what a pistol does. */
      pushes: 170,
    },
    nailer: {
      ...{ holds: 4, every: 5, reload: 26 },
      ...{ pellets: 1, spread: 16, range: 11 * TILE, pushes: 60 },
    },
    /** Always there, and quick, but only as far as an arm. */
    knife: {
      every: 9,
      /** How far before one it hits somebody's side, and how far to each side of one. */
      ...{ reach: 0.85 * TILE, half: degrees(50), pushes: 100 },
      /** Who comes into it so many steps from its beginning is still hit, */
      // so that a stab that comes a little early isn't lost.
      lasts: 3,
    },
  },
  // Three seconds
  bandage: { takes: 60, hearts: 2 },
  /** What one hears of others: how far, and what is left of it behind a wall, in percent. */
  hearing: {
    reach: {
      ...{ wheels: 10 * TILE, shuffles: 8.5 * TILE },
      ...{ snores: 7 * TILE, mutters: 11 * TILE },
    },
    muffled: 60,
    /** How often they mutter, in percent. */
    mutters: 22,
  },
  /** How fast one walks and runs, in percent of how fast one is in the yard. */
  paces: { walks: 78, runs: 115 },
  foes: {
    /** A hit takes so many times as much from who knows of nobody. */
    surprise: 3,
    /** What they see, as above. */
    sight: { near: 1.3 * TILE, half: degrees(55), far: 9 * TILE },
    /**
     * How sure they get in a step that somebody is there: so much right before them, and so
     * much as far off as they see. At a hundred they are, and at `wonders` they ask themselves.
     */
    ...{ sureNear: 22, sureFar: 3.5, wonders: 30 },
    /** So much of it is gone in a step in which they see nobody. */
    forgets: 3,
    /** Who dozes gets sure more slowly, and who looks for somebody more quickly, in percent. */
    ...{ dozing: 55, looking: 170 },
    /** and who sits somewhere or is busy far more slowly. */
    sitting: 22,
    /** What is left of a noise behind a wall, in percent. */
    muffled: 65,
    /** What is left of a noise for who is fast asleep, in percent. */
    asleep: 45,
    /**
     * Who sits awake stirs: every so many steps they may look aside, so far at most, and
     * back again.
     */
    stirs: { every: 50, aside: degrees(70) },
    /** They know where somebody is for so long after they lost sight of them. */
    knows: 14,
    /** Nobody is chased who is further away than this. */
    loses: 15 * TILE,
    /** Whoever has just seen somebody gets their breath first. */
    gasps: 9,
    /** How long they listen, and look about where something was. */
    ...{ listens: 18, looksAbout: 60, seeksAbout: 90 },
    /** How far they turn in a step. */
    turns: 230,
    /** How fast they wander, go home, and go to look, in a step. */
    ...{ wanders: 110, goesHome: 230, looks: 230, seeks: 560 },
    /**
     * How fast they are after somebody who isn't near enough yet for what they do: faster than
     * one walks, and slower than one runs.
     */
    hurries: 640,
    /** They go for where somebody who runs is about to be, so many steps ahead at most. */
    foresees: 18,
    /** How long they doze, at least, and how much longer at most. */
    ...{ dozes: 70, longer: 160 },
    /** They never look for somebody for longer than this. */
    most: 500,
  },
} as const
export type RaidNumbers = typeof RAID
