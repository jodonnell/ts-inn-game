import {
  isId,
  isRecord,
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  where,
  whole,
  type Is,
} from "../check/is"
import { MOST_ROUNDS, type Arm, type FoundId, type Gear, type Kit } from "./kit"
import type { Point } from "../world"
import type { Lie, Mind, Raid } from "./state"

/* Whether data from outside is something of a raid. */

const isMany = whole(0, MOST_ROUNDS)
const isFound: Is<FoundId> = keyOf({
  ...{ shotgun: 0, nailer: 0, mop: 0 },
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
  }),
  sure: maybe(whole(0, 100)),
  at: maybe(recordOf<Point>({ x: isFar, y: isFar })),
  ...{ there: maybe(isStep), saw: maybe(isStep) },
})

const isLie = recordOf<Lie>({ x: isFar, y: isFar, kit: maybe(isKit) })

export const isRaid: Is<Raid> = recordOf<Raid>({
  lies: (data): data is Raid["lies"] => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return all.length < 100 && all.every(([id, lie]) => isId(id) && isLie(lie))
  },
  carries: maybe(isId),
})
