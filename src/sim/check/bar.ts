import type { Config } from "../config"
import type { RegularId } from "../config/bar"
import type {
  Bar,
  Drink,
  Glass,
  Guest,
  Tipsy,
  Town,
  Townsperson,
} from "../state"
import type { World } from "../world"
import {
  areOf,
  isDay,
  isId,
  isMinute,
  isRandom,
  isStep,
  isTrue,
  isWhole,
  keyOf,
  listOf,
  maybe,
  recordOf,
  setOf,
  where,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { isSaid, placesIn } from "./places"

/** Whether data is what somebody has in the bar on an evening. */
export const visitIn = ({ bar }: Config): Is<NonNullable<Guest["bar"]>> => {
  const isCount = whole(1, bar.most.to)
  return where(
    recordOf<NonNullable<Guest["bar"]>>({
      ...{ day: isDay, most: isCount, had: maybe(isCount) },
      wants: maybe(keyOf<Drink>(bar.drinks)),
      ...{ since: maybe(isStep), until: maybe(isMinute) },
      asleep: maybe(isTrue),
    }),
    ({ wants, since, until, asleep }) =>
      !(asleep && (wants ?? until) !== undefined) &&
      (wants === undefined) === (since === undefined) &&
      (wants === undefined || until === undefined),
  )
}

/** Whether data is how somebody sings, or was asked not to. Who has begun again doesn't once more. */
export const tipsyIn = ({ singing: { again, wakes } }: Config): Is<Tipsy> =>
  where(
    recordOf<Tipsy>({
      voice: maybe(keyOf(wakes)),
      hushed: maybe(isStep),
      again: maybe(whole(again.after.from, again.after.to - 1)),
    }),
    (tipsy) =>
      (tipsy.voice === undefined) === (tipsy.hushed !== undefined) &&
      !(tipsy.voice === "softly" && tipsy.again !== undefined),
  )

/** Whether data is those from the town. */
const townIn = (world: World, config: Config): Is<Town> => {
  const { isPlace, isThrough } = placesIn(world)
  const seats = (world.barSeats ?? []).map(({ id }) => [id, 0] as const)
  const isRegular = keyOf<RegularId>(config.bar.town.regulars)
  const isTownsperson = where(
    recordOf<Townsperson>({
      ...{ id: isId, look: isWhole, place: isPlace },
      through: maybe(isThrough),
      does: keyOf<Townsperson["does"]>({
        ...{ comes: 0, sits: 0, rises: 0, leaves: 0 },
      }),
      since: isStep,
      seat: maybe(keyOf(Object.fromEntries(seats))),
      bar: visitIn(config),
      says: maybe(isSaid),
      ...{ wantsRoom: maybe(isTrue), regular: maybe(isRegular) },
      ...{ tipsy: maybe(tipsyIn(config)), with: maybe(isId) },
    }),
    ({ does, seat, bar }) =>
      (does === "comes" || (does === "leaves") === (seat === undefined)) &&
      (does === "sits" || (bar.wants ?? bar.until ?? bar.asleep) === undefined),
  )
  return recordOf<Town>({
    ...{ random: isRandom, day: isDay, came: isWhole, next: isMinute },
    word: whole(0, config.bar.town.come.byWord.length - 1),
    ...{ pleased: maybe(isWhole), vain: maybe(isWhole) },
    been: maybe(setOf(isRegular)),
    people: where(
      listOf(isTownsperson),
      (all) => new Set(all.map(({ id }) => id)).size === all.length,
    ),
  })
}

/** Whether data is the bar of this inn. */
export const barIn = (world: World, config: Config): Is<Bar> => {
  const { barSeats = [] } = world
  const { bar } = config
  const isSeat = keyOf(Object.fromEntries(barSeats.map(({ id }) => [id, 0])))
  type At<Kind> = Extract<Glass["at"], { kind: Kind }>
  const isCarried = recordOf<At<"carried">>({
    ...{ kind: keyOf({ carried: 0 }), by: isId },
  })
  const isBefore = recordOf<At<"seat">>({
    ...{ kind: keyOf({ seat: 0 }), seat: isSeat },
  })
  const isInSink = recordOf<At<"sink">>({ kind: keyOf({ sink: 0 }) })
  const isGlass = where(
    recordOf<Glass>({
      drink: maybe(keyOf<Drink>(bar.drinks)),
      half: maybe(isTrue),
      at: (data): data is Glass["at"] =>
        isCarried(data) || isBefore(data) || isInSink(data),
    }),
    ({ drink, half, at }) =>
      (half === undefined || drink === "beer") &&
      (drink === undefined || at.kind !== "sink"),
  )
  const pourOf = (most: number) =>
    maybe(
      recordOf<NonNullable<NonNullable<Bar["pours"]>[Drink]>>({
        ...{ by: isId, steps: whole(1, most), over: maybe(isTrue) },
      }),
    )
  const ids = Array.from({ length: bar.glasses }, (_, i) => `glass-${i + 1}`)
  return recordOf<Bar>({
    opensOn: isDay,
    town: maybe(townIn(world, config)),
    next: maybe(isMinute),
    glasses: maybe(areOf(new Set(ids), isGlass)),
    pours: maybe(
      recordOf<NonNullable<Bar["pours"]>>({
        whiskey: pourOf(bar.drinks.whiskey.workSteps),
        beer: pourOf(bar.tap.stops),
        cocktail: pourOf(bar.drinks.cocktail.workSteps),
        glasses: pourOf(bar.washSteps),
      }),
    ),
  })
}
