import type { World } from "../world"
import { isFound, isRounds } from "../raid/check"
import { TURN } from "../yard/geometry"
import {
  isDay,
  isId,
  isRandom,
  isRecord,
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  setOf,
  where,
  whole,
  type Is,
} from "../check/is"
import { placesIn } from "../check/places"
import { FOUND, LOOT, MEALS, WARES } from "./gives"
import { LINES } from "./lines"
import type { LootId } from "./place"
import type { Bag, Freed, Housemate, Kept, Night, Talk, Town } from "./state"
import { NIGHT } from "./numbers"
import { isYard } from "../yard/check"
import type { Yard } from "../yard/state"
import { NIGHTS } from "./map/town"

/* Whether data from a friend's window is a town with a night in it. */

const isFar = whole(0, 10_000_000)
const PLACE = { x: isFar, y: isFar }
const isWay = whole(0, TURN - 1)
/** More of a kind would only be there to hold a window up. */
const MOST = 500

/** Each by an id, whatever that is. */
const listed =
  <T>(is: Is<T>): Is<Readonly<Record<string, T>>> =>
  (data): data is Readonly<Record<string, T>> => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return all.length <= MOST && all.every(([id, each]) => isId(id) && is(each))
  }

const isLoot: Is<LootId> = keyOf(FOUND)
const isPack = listOf(isLoot)

const isBags = listOf(
  recordOf<Bag>({
    ...{ ...PLACE, owner: isId, what: isPack },
    rounds: maybe(isRounds),
    foes: listOf(
      keyOf({ runner: 0, spitter: 0, last: 0, hider: 0, caller: 0 }),
    ),
  }),
)

const isNight = recordOf<Night>({
  ...{ seed: isRandom, began: isStep },
  hats: listed(isId),
  lies: listed(
    listOf((data): data is LootId | null => data === null || isLoot(data)),
  ),
  uncovered: listed(
    recordOf<Night["uncovered"][string]>({
      ...{ shown: whole(0, MOST), took: whole(0, NIGHT.uncovers.odd) },
    }),
  ),
  ...{ packs: listed(isPack), bags: isBags },
  places: whole(1, 100),
  searches: listed(
    recordOf<Night["searches"][string]>({
      ...{ spot: isId, since: isStep, stands: maybe(isTrue) },
    }),
  ),
  baker: maybe(
    recordOf<Freed>({
      ...{ ...PLACE, way: isWay, goes: maybe(isTrue) },
      does: keyOf({ waits: 0, follows: 0, ducks: 0, flees: 0, hides: 0 }),
      ...{ since: isStep, helped: whole(0, NIGHT.baker.helped) },
      hurt: maybe(isStep),
    }),
  ),
  isAway: maybe(isTrue),
  leaves: whole(0, NIGHT.leaves),
})

export const townIn = (world: World): Is<Town> => {
  const { isPlace, isThrough } = placesIn(world)
  const isHeard = keyOf({ medicine: 0, baker: 0, villa: 0 })
  return recordOf<Town>({
    ...{ seed: isRandom, nights: isDay },
    stock: recordOf<Town["stock"]>(
      Object.fromEntries(
        LOOT.map((each) => [each, whole(0, 100_000)]),
      ) as Readonly<Record<LootId, Is<number>>>,
    ),
    ...{ had: setOf(isLoot), heard: setOf(isHeard), bags: isBags },
    kept: listed(recordOf<Kept>({ arms: setOf(isFound), rounds: isRounds })),
    ...{ owns: setOf(keyOf(WARES)), meals: listed(setOf(keyOf(MEALS))) },
    patient: recordOf<Town["patient"]>({
      ...{ id: isId, since: maybe(isDay) },
      ...{ isUp: maybe(isTrue), thanked: maybe(isTrue) },
    }),
    teller: maybe(isId),
    baker: maybe(
      recordOf<Housemate>({
        ...{ since: isDay, place: isPlace, through: maybe(isThrough) },
        seat: maybe(
          keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0]))),
        ),
      }),
    ),
    thanked: setOf(isId),
    bread: maybe(
      recordOf<NonNullable<Town["bread"]>>({
        ...{ day: isDay, loaves: whole(0, 100), coffee: maybe(isTrue) },
        wanted: listOf(
          recordOf<NonNullable<Town["bread"]>["wanted"][number]>({
            ...{ guest: isId, since: isStep },
          }),
        ),
        had: setOf(isId),
      }),
    ),
    carries: setOf(isId),
    talks: listed(
      recordOf<Talk>({ who: isId, line: keyOf(LINES), page: whole(0, 20) }),
    ),
    ...{ waits: maybe(isStep), rests: setOf(isId), night: maybe(isNight) },
    news: maybe(
      recordOf<NonNullable<Town["news"]>>({
        kind: keyOf({ home: 0, dawn: 0, down: 0 }),
        ...{ at: isStep, brought: isPack, baker: maybe(isTrue) },
      }),
    ),
  })
}

/** A fight as well, as it can be a stroll on a night that the map has. */
export const isYardOfTown: Is<Yard> = where(
  isYard,
  ({ stroll }) => stroll === undefined || stroll.night < NIGHTS,
)
