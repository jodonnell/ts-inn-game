import type { Config } from "../config"
import type { Bar, Drink, Glass } from "../state"
import type { World } from "../world"
import {
  areOf,
  isDay,
  isId,
  isMinute,
  isTrue,
  keyOf,
  maybe,
  recordOf,
  where,
  whole,
  type Is,
} from "./is"

/** Whether data is the bar of this inn. */
export const barIn = ({ barSeats = [] }: World, { bar }: Config): Is<Bar> => {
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
