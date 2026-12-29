import {
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  where,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { GUN_STEPS } from "./betters"
import {
  isFoundId,
  isGun,
  MOST_ROUNDS,
  TAKES,
  type Rounds,
  type Arm,
  type FoundId,
  type Gear,
  type GunId,
  type Kit,
} from "./kit"
import type { Point } from "@/src/shared/sim/places"
import type { Mind, Sense } from "./state"

/* Whether data from outside is something of a raid. */

const isMany = whole(0, MOST_ROUNDS)
export const isFound: Is<FoundId> = keyOf(TAKES)
export const isGunId: Is<GunId> = (data): data is GunId =>
  typeof data === "string" && isGun(data)
export const isRounds: Is<Rounds> = recordOf<Rounds>({
  ...{ cartridges: isMany, shells: isMany, nails: isMany },
})

export const isKit: Is<Kit> = recordOf<Kit>({
  arms: where(
    listOf(
      recordOf<Arm>({
        ...{ kind: isFound, loaded: isMany },
        steps: maybe(whole(1, GUN_STEPS)),
      }),
    ),
    (arms) => new Set(arms.map(({ kind }) => kind)).size === arms.length,
  ),
  ...{ cartridges: isMany, shells: isMany, nails: isMany },
  bandages: isMany,
})

const HELD = { pistol: 0, knife: 0, ...TAKES }
const { pistol: _, ...DRAWN } = HELD
void _

export const isGear: Is<Gear> = where(
  recordOf<Gear>({
    kit: isKit,
    hand: maybe(keyOf(DRAWN)),
    last: maybe(keyOf(HELD)),
    second: maybe(isFound),
  }),
  ({ kit, hand, last, second }) =>
    [hand, last, second].every(
      (what) =>
        what === undefined ||
        !isFoundId(what) ||
        kit.arms.some(({ kind }) => kind === what),
    ),
)

const isFar = whole(-1_000_000, 1_000_000)

export const isMind: Is<Mind> = recordOf<Mind>({
  ...{ x: isFar, y: isFar, wanders: whole(0, 1_000_000), since: isStep },
  mood: keyOf({
    ...{ dozes: 0, wanders: 0, listens: 0, looks: 0, seeks: 0, chases: 0 },
    hunts: 0,
  }),
  ...{ hunts: maybe(isTrue), keen: maybe(isTrue) },
  senses: maybe(keyOf<Sense>({ sees: 0, hears: 0, smells: 0 })),
  sits: maybe(keyOf({ awake: 0, asleep: 0, busy: 0 })),
  sure: maybe(whole(0, 100)),
  at: maybe(recordOf<Point>({ x: isFar, y: isFar })),
  ...{ there: maybe(isStep), saw: maybe(isStep) },
})
