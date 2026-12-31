import {
  isId,
  isRandom,
  isRecord,
  isStep,
  isTrue,
  keyOf,
  maybe,
  recordOf,
  where,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { GUN_STEPS, KNIFE_STEPS } from "../raid/betters"
import { isGear, isMind } from "../raid/check"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"
import { ARENA_IDS, isMapId, wavesIn } from "./arena"
import { TURN } from "./geometry"
import { YARD } from "./numbers"
import type {
  Blue,
  Fighter,
  Foe,
  Phase,
  Puddle,
  Shot,
  Spit,
  Yard,
} from "./state"

/* Whether data from a friend's window is a yard with a fight in it. */

const isWay = whole(0, TURN - 1)
const isCount = whole(0, 1_000_000)
/** No arena is wider, and nothing flies further. */
const FURTHEST = 1_000_000
const isFar = whole(-FURTHEST, FURTHEST)
/** More of a kind at once would only be there to hold a window up. */
const MOST = 2000

/** More than any gear gives. */
const MOST_HEARTS = 2 * YARD.fighter.hearts
const MOST_ROUNDS = 3 * YARD.pistol.rounds

const PLACE = { x: isFar, y: isFar }

const isPair = recordOf<Blue>({
  ...{ left: whole(0, MOST_HEARTS), most: whole(1, MOST_HEARTS) },
})
export const isBlue = (data: unknown): data is Blue =>
  isPair(data) && data.left <= data.most

const isFighter = recordOf<Fighter>({
  x: whole(0, FURTHEST),
  y: whole(0, FURTHEST),
  aim: isWay,
  way: isWay,
  goes: maybe(isTrue),
  runs: maybe(isTrue),
  hearts: whole(0, MOST_HEARTS),
  blue: maybe(isBlue),
  rolls: maybe(isStep),
  rested: isStep,
  wants: maybe(isStep),
  hurt: maybe(isStep),
  wades: maybe(whole(1, YARD.fighter.wadesFor)),
  rounds: whole(0, MOST_ROUNDS),
  ready: isStep,
  ...{ pulls: maybe(isStep), clicks: maybe(isStep) },
  loads: maybe(isStep),
  fired: isCount,
  down: maybe(
    recordOf<NonNullable<Fighter["down"]>>({
      since: isStep,
      helped: whole(0, YARD.fighter.helpSteps),
      isForGood: maybe(isTrue),
    }),
  ),
  gear: maybe(
    recordOf<NonNullable<Fighter["gear"]>>({
      hearts: whole(1, MOST_HEARTS),
      speed: whole(1, 2 * YARD.fighter.speed),
      rounds: whole(1, MOST_ROUNDS),
      pistol: maybe(whole(1, GUN_STEPS)),
      knife: maybe(whole(1, KNIFE_STEPS)),
    }),
  ),
  away: maybe(isTrue),
  found: maybe(isGear),
  stands: maybe(isStep),
  ...{
    swings: maybe(isStep),
    hidden: (data): data is undefined => data === undefined,
    binds: maybe(isStep),
  },
})

/** What pushes somebody most does so three times as much as a pistol. */
const isPush = whole(-3 * YARD.push.first, 3 * YARD.push.first)

const isFoe = recordOf<Foe>({
  ...PLACE,
  kind: keyOf({
    runner: 0,
    spitter: 0,
    last: 0,
    hider: 0,
    caller: 0,
    clay: 0,
    glazed: 0,
  }),
  does: keyOf({ comes: 0, walks: 0, warns: 0, runs: 0, rests: 0 }),
  since: isStep,
  way: isWay,
  left: whole(1, 1000),
  ready: isStep,
  hit: maybe(isStep),
  push: maybe(
    recordOf<Point>({
      x: isPush,
      y: isPush,
    }),
  ),
  trick: maybe(keyOf({ run: 0, fan: 0, ring: 0 })),
  mind: maybe(isMind),
})

const isShot = recordOf<Shot>({
  ...PLACE,
  by: isId,
  way: isWay,
  arm: maybe(keyOf({ shotgun: 0, nailer: 0 })),
  steps: maybe(whole(1, GUN_STEPS)),
  through: maybe(isId),
  since: isStep,
  over: maybe(
    recordOf<NonNullable<Shot["over"]>>({
      at: isStep,
      far: isFar,
      on: keyOf({ foe: 0, thing: 0, air: 0 }),
    }),
  ),
})

/** Each by an id, whatever that is. */
const listed =
  <T>(is: Is<T>): Is<Readonly<Record<string, T>>> =>
  (data): data is Readonly<Record<string, T>> => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return all.length <= MOST && all.every(([id, each]) => isId(id) && is(each))
  }

export const isYard: Is<Yard> = where(
  recordOf<Yard>({
    ...{ arena: keyOf(ARENA_IDS), map: maybe(isMapId) },
    stroll: maybe(
      recordOf<NonNullable<Yard["stroll"]>>({
        night: whole(0, 1000),
        quiet: maybe(isTrue),
        minute: maybe(whole(0, MINUTES_PER_DAY - 1)),
      }),
    ),
    seed: isRandom,
    phase: recordOf<Phase>({
      kind: keyOf({ breath: 0, fight: 0, lost: 0, won: 0 }),
      since: isStep,
    }),
    ...{ wave: isCount, come: isCount, many: whole(1, 100), burst: isCount },
    fighters: listed(isFighter),
    foes: listed(isFoe),
    shots: listed(isShot),
    spits: listed(
      recordOf<Spit>({
        ...{ ...PLACE, way: isWay, since: isStep },
        is: maybe(keyOf({ bullet: 0 })),
      }),
    ),
    puddles: listed(recordOf<Puddle>({ ...PLACE, since: isStep })),
  }),
  ({ arena, stroll, wave }) =>
    wave < wavesIn(arena) && (arena === "stroll") === (stroll !== undefined),
)

/** Whether there is a fighter for each of these players, and no other. */
export const isFoughtBy = (
  { fighters }: Yard,
  players: readonly Readonly<{ id: string }>[],
) =>
  Object.keys(fighters).length === players.length &&
  players.every(({ id }) => Object.hasOwn(fighters, id))
