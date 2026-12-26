import {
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
import type { Raid } from "./state"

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

export const isRaid: Is<Raid> = recordOf<Raid>({})
