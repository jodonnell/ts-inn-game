import { RAID } from "../raid/numbers"
import type { FoeKind } from "./state"

/*
 * How the yard feels, in numbers. All that takes time is in steps, of which a second has 20,
 * and all that is far or fast is in units, of which a tile has 3200. See
 * docs/combat-prototype.md for what each does to the feel of it.
 */

const TILE = 3200

export const YARD = {
  fighter: {
    /** In a step. 4.5 tiles a second */
    speed: 720,
    /** How far their body reaches for walls, and for what hurts: less, to be fair. */
    radius: 1000,
    hurtRadius: 850,
    hearts: 6,
    /** For so long nothing hurts them after they were hurt. */
    // A second
    spared: 20,
    /** So long they can stand in acid before it hurts. */
    wadesFor: 6,
    /** How long somebody holds E beside them to get them up, and with how many hearts. */
    helpSteps: 36,
    helpReach: 1.6 * TILE,
    helpedTo: 3,
  },
  roll: {
    /** How far each step of it goes: quick at first. 3.5 tiles in half a second */
    steps: [1500, 1500, 1450, 1350, 1250, 1100, 950, 800, 700, 600],
    /** Nothing hurts them for so many of those, */
    safe: 8,
    /** and they can roll again so long after it. */
    wait: 4,
    /** One that was asked for too early still comes for so long. */
    wanted: 4,
  },
  pistol: {
    rounds: 10,
    /** From one shot to the next. Five a second */
    every: 4,
    // 0.9 seconds
    reload: 18,
    /** In a step. 17 tiles a second */
    speed: 2720,
    range: 14 * TILE,
    /** How far before them it leaves the pistol. */
    muzzle: 0.55 * TILE,
    /** So far off their aim it can go, to either side. */
    spread: 10,
    /** For how long what is left of it is told of. */
    lingers: 3,
  },
  /**
   * How far a shot pushes who is hit in the first step, and how much is left of it in the
   * next, in percent. How much of it each kind of guest gives way to is with them.
   */
  push: { first: 520, left: 45, least: 60 },
  spit: {
    /** In a step. 5.6 tiles a second */
    speed: 900,
    range: 9.5 * TILE,
    radius: 640,
  },
  /** Of who hunts one through the town. */
  bullet: RAID.hunters.bullet,
  puddle: {
    // 4 seconds
    lasts: 80,
    radius: 0.62 * TILE,
  },
  foes: {
    /** They climb in for so long, and hurt nobody. */
    comes: 16,
    runner: {
      ...{ radius: 1050, left: 3, speed: 250, gives: 100 },
      /** From how near they run, and what comes before it. */
      runsFrom: 6 * TILE,
      warns: 13,
      /** They still turn to who they are after until so many steps before it. */
      fixed: 4,
      run: { speed: 1120, steps: 15 },
      rests: 18,
      waits: 24,
    },
    spitter: {
      ...{ radius: 1050, left: 2, speed: 300, gives: 100 },
      /** They go away from who is nearer, and closer to who is further off. */
      ...{ near: 5 * TILE, far: 7.5 * TILE },
      ...{ warns: 15, fixed: 5, rests: 8, waits: 44 },
    },
    hider: {
      ...{ radius: 1150, left: 3, speed: 235, gives: 45 },
      ...{ warns: 13, fixed: 4, rests: 24, waits: 22 },
      /** A shove with all that they have, which doesn't go far. */
      ...{ runsFrom: 2.7 * TILE, run: { speed: 1000, steps: 7 } },
      /** How far their luggage keeps shots off, to either side, and how far they turn in a step. */
      // 65 degrees, and a quarter of a turn in a second and a half
      ...{ covers: 740, turns: 34 },
    },
    caller: {
      ...{ radius: 1050, left: 2, speed: 300, gives: 100 },
      ...{ near: 5 * TILE, far: 8 * TILE },
      // They draw a breath of more than a second.
      ...{ warns: 24, fixed: 24, rests: 16, waits: 170 },
      /** They call for as long as others run. */
      ...{ runsFrom: 13 * TILE, run: { speed: 0, steps: 18 } },
    },
    last: {
      ...{ radius: 1900, left: 50, speed: 290, gives: 12 },
      ...{ warns: 18, fixed: 5, rests: 24, waits: 16 },
      run: { speed: 1180, steps: 22 },
      /** How many spits a fan has, and how far it opens. A ring goes all round. */
      ...{ fan: 7, opens: 1000, ring: 14 },
    },
    /** Only in the town. */
    clay: RAID.hunters.clay,
    glazed: RAID.hunters.glazed,
  } satisfies Record<FoeKind, unknown> & { comes: number },
  waves: {
    /** Between two of them. */
    // 3.5 seconds
    breath: 70,
    /** What everybody gets back for each. */
    hearts: 1,
    /** For two players so many times as many come, and are there at once, in percent. */
    ...{ forTwo: 185, atOnceForTwo: 170 },
    /** They come in no nearer to a player than this. */
    away: 6 * TILE,
  },
  /** Nobody starts again by a press meant for the fight. */
  // Three quarters of a second
  startsAfter: 15,
} as const
export type Numbers = typeof YARD &
  Readonly<{
    /** How fast one walks and runs, in percent of that, where one can do both. */
    paces?: Readonly<{ walks: number; runs: number }>
    /**
     * It is outside, where each pull of the trigger is one shot, and one that came too early
     * still counts for so many steps. The pistol holds so many rounds there, and there are no
     * more than one has.
     */
    outside?: Readonly<{ wanted: number; holds: number }>
    /**
     * All of them are on edge: how soon they notice somebody, and from how far off, in percent of
     * what they do otherwise. See `surge` in raid/numbers.ts.
     */
    edge?: Readonly<{ soon: number; far: number }>
  }>
