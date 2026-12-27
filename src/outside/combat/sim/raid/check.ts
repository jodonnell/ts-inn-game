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
import {
  MOST_ROUNDS,
  TAKES,
  type Rounds,
  type Arm,
  type FoundId,
  type Gear,
  type Kit,
} from "./kit"
import type { Point } from "@/src/shared/sim/places"
import type { Mind } from "./state"

/* Whether data from outside is something of a raid. */

const isMany = whole(0, MOST_ROUNDS)
export const isFound: Is<FoundId> = keyOf(TAKES)
export const isRounds: Is<Rounds> = recordOf<Rounds>({
  ...{ shells: isMany, nails: isMany },
})

export const isKit: Is<Kit> = recordOf<Kit>({
  arms: where(
    listOf(recordOf<Arm>({ kind: isFound, loaded: isMany })),
    (arms) => new Set(arms.map(({ kind }) => kind)).size === arms.length,
  ),
  ...{ shells: isMany, nails: isMany, bandages: isMany },
})

export const isGear: Is<Gear> = where(
  recordOf<Gear>({
    kit: isKit,
    second: maybe(isFound),
    isOut: maybe(isTrue),
  }),
  ({ kit, second, isOut }) =>
    second === undefined
      ? !isOut
      : kit.arms.some(({ kind }) => kind === second),
)

const isFar = whole(-1_000_000, 1_000_000)

export const isMind: Is<Mind> = recordOf<Mind>({
  ...{ x: isFar, y: isFar, wanders: whole(0, 1_000_000), since: isStep },
  mood: keyOf({
    ...{ dozes: 0, wanders: 0, listens: 0, looks: 0, seeks: 0, chases: 0 },
    hunts: 0,
  }),
  hunts: maybe(isTrue),
  sits: maybe(keyOf({ awake: 0, asleep: 0, busy: 0 })),
  sure: maybe(whole(0, 100)),
  at: maybe(recordOf<Point>({ x: isFar, y: isFar })),
  ...{ there: maybe(isStep), saw: maybe(isStep) },
})
