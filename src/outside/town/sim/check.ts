import { isRounds } from "@/src/outside/combat/sim/raid/check"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import {
  isId,
  isRandom,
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
} from "@/src/shared/sim/is"
import type { Drop } from "./drops"
import { FOUND } from "./gives"
import { isWellPacked, type Pack, type Packed, type Room } from "./packing"
import type { LootId, RescuedId } from "./place"
import type { Bag, Captive, Errand, Freed, Stray, Night } from "./state"
import type { Left } from "./trips"
import { NIGHT } from "./numbers"
import { isYard } from "@/src/outside/combat/sim/yard/check"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { NIGHTS } from "./map/town"

/* Whether data from a friend's window is a town with a night in it. */

const isFar = whole(0, 10_000_000)
const PLACE = { x: isFar, y: isFar }
const isWay = whole(0, TURN - 1)
/** More of a kind would only be there to hold a window up. */
const MOST = 500

/** Each by an id, whatever that is. */
export const listed =
  <T>(is: Is<T>): Is<Readonly<Record<string, T>>> =>
  (data): data is Readonly<Record<string, T>> => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return all.length <= MOST && all.every(([id, each]) => isId(id) && is(each))
  }

export const isLoot: Is<LootId> = keyOf(FOUND)
export const isLootList = listOf(isLoot)
const isPack: Is<Pack> = listOf(
  recordOf<Packed>({
    ...{ what: isLoot, x: whole(0, MOST), y: whole(0, MOST) },
    isTurned: maybe(isTrue),
  }),
)
/** One in which nothing lies over anything else, nor over its edge. */
export const isPackIn = (room: Room): Is<Pack> =>
  where(isPack, (pack) => isWellPacked(pack, room))

export const isBags = listOf(
  recordOf<Bag>({
    ...{ ...PLACE, owner: isId, what: isLootList },
    rounds: maybe(isRounds),
    foes: listOf(
      keyOf({
        runner: 0,
        spitter: 0,
        last: 0,
        hider: 0,
        caller: 0,
        clay: 0,
        glazed: 0,
      }),
    ),
  }),
)

/** What stays as it is until the next morning. */
const LEFT = {
  lies: listed(
    listOf((data): data is LootId | null => data === null || isLoot(data)),
  ),
  uncovered: listed(
    recordOf<Night["uncovered"][string]>({
      ...{ shown: whole(0, MOST), took: whole(0, NIGHT.uncovers.odd) },
    }),
  ),
  drops: maybe(listed(recordOf<Drop>({ ...PLACE, what: isLoot }))),
  pump: maybe(
    recordOf<NonNullable<Night["pump"]>>({
      ...{ at: isId, ran: whole(0, NIGHT.pump.takes), taken: maybe(isTrue) },
    }),
  ),
  cars: maybe(listed(whole(0, NIGHT.siphon.takes))),
}
export const isRescued = keyOf<RescuedId>({
  armorer: 0,
  baker: 0,
  sally: 0,
  lyle: 0,
  auguste: 0,
  ramona: 0,
})
export const isLeft = recordOf<Left>({
  ...{ ...LEFT, hides: maybe(isRescued) },
})

const FREED = {
  ...{ ...PLACE, way: isWay, goes: maybe(isTrue) },
  does: keyOf<Freed["does"]>({
    ...{ waits: 0, follows: 0, ducks: 0, flees: 0, hides: 0 },
  }),
  ...{ since: isStep, helped: whole(0, NIGHT.freed.helped) },
  hurt: maybe(isStep),
}

const isAnyNight = recordOf<Night>({
  ...{ ...LEFT, seed: isRandom, began: isStep },
  hats: listed(isId),
  ...{ packs: listed(isPack), bags: isBags },
  places: whole(1, 100),
  searches: listed(
    recordOf<Night["searches"][string]>({
      ...{ spot: isId, since: isStep, stands: maybe(isTrue) },
    }),
  ),
  hunters: maybe(
    recordOf<NonNullable<Night["hunters"]>>({
      ...{ came: whole(0, 1_000_000), since: maybe(isStep) },
    }),
  ),
  first: maybe(recordOf<NonNullable<Night["first"]>>({ came: maybe(isStep) })),
  captive: maybe(recordOf<Captive>({ ...FREED, who: isRescued })),
  stray: maybe(
    recordOf<Stray>({
      ...{ ...FREED, id: isId, look: whole(1, 100) },
      sits: recordOf<Stray["sits"]>(PLACE),
      ...{ to: maybe(recordOf<Stray["sits"]>(PLACE)), isThere: maybe(isTrue) },
    }),
  ),
  errands: maybe(
    listOf(
      recordOf<Errand>({
        ...{ what: isLoot, spot: isId, leftAt: maybe(isStep) },
      }),
    ),
  ),
  ...{ outdoors: listed(whole(1, 100_000)), spent: listed(whole(0, 100_000)) },
  leaves: listed(whole(0, NIGHT.leaves)),
})

/** Nothing in a backpack lies over anything else, and nobody has been out for too long. */
export const isNight: Is<Night> = where(
  isAnyNight,
  ({ packs, places, outdoors, spent }) =>
    Object.values(packs).every((pack) => isWellPacked(pack, places)) &&
    Object.entries(spent).every(([id, steps]) => steps <= (outdoors[id] ?? 0)),
)

/** A fight as well, as it can be a stroll on a night that the map has. */
export const isYardOfTown: Is<Yard> = where(
  isYard,
  ({ stroll }) => stroll === undefined || stroll.night < NIGHTS,
)
