import { RESCUED } from "@/src/outside/town/sim/place"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Town, WholeState } from "./state"

/*
 * What there is to eat and to drink, and who had some. All that anybody eats of what was brought
 * home is counted here in portions: one of each a day for every guest, and for whoever lives here.
 */

/** How many are in a box. */
export const PORTIONS = { box: 4 } as const

export type Used = "food" | "water"
/** What is true of somebody who had none of it. */
const MINDED = { food: "hungry", water: "thirsty" } as const
const OPENED = { food: "opened", water: "openedWater" } as const

/** When on a day without any of it they have had enough, in minutes after midnight. */
export const ENOUGH_AT = 12 * 60

/**
 * What a breakfast for so many takes, and a thin one, which takes half of that. It is a portion for
 * each, or half a one if there is a dinner to come that takes the rest.
 */
export const forBreakfast = (heads: number, hasDinner: boolean) => {
  const proper = hasDinner ? Math.ceil(heads / 2) : heads
  return { thin: Math.ceil(proper / 2), proper }
}

/**
 * What each dinner for so many takes. The usual one takes what breakfast leaves of a portion for
 * each, soup is mostly water, and a feast is a whole portion for each on top of breakfast.
 */
export const forDinner = (heads: number) => ({
  soup: Math.floor(heads / 4),
  usual: Math.floor(heads / 2),
  feast: heads,
})

/** All that is left, with what is left of an open box. */
export const portionsOf = (
  town: Pick<Town, "stock" | "opened" | "openedWater">,
  what: Used = "food",
): number => town.stock[what] * PORTIONS.box + (town[OPENED[what]] ?? 0)

/** Everybody who is to have a portion, by their ids: guests go first. */
export const headsOf = ({
  guests,
  town,
}: Pick<WholeState, "guests" | "town">): readonly string[] => [
  ...guests.filter(({ room }) => room !== null).map(({ id }) => id),
  ...RESCUED.filter((who) => town?.residents[who] !== undefined),
]

/** Who had some of it on this day. */
export const hadOf = (
  { supplied }: Pick<Town, "supplied">,
  what: Used,
  day: number,
): readonly string[] => (supplied?.day === day && supplied[what]) || []

/**
 * Whoever is still to have some today. Who comes in once noon is over had theirs on the way, and so had
 * whoever was brought home on this day.
 */
export const withoutAny = (
  state: WholeState,
  what: Used,
  config: Config,
): readonly string[] => {
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const had = hadOf(state.town!, what, day)
  const isLate = minutesIntoDay(now, config) >= ENOUGH_AT
  const justCame = state.guests
    .filter(({ cameOn }) => isLate && cameOn >= day)
    .map(({ id }) => id)
  const { residents } = state.town!
  const justSaved = RESCUED.filter((who) => (residents[who]?.since ?? 0) > day)
  const not = [...had, ...justCame, ...justSaved]
  return headsOf(state).filter((id) => !not.includes(id))
}

/** Whether there was a meal for the guests on this day. Who lives here may eat by themselves. */
export const isFed = (
  town: Pick<Town, "supplied" | "residents">,
  day: number,
): boolean => hadOf(town, "food", day).some((id) => !(id in town.residents))

/** The town with so many fewer, or without any if there are less. An open box goes first. */
export const withFewer = (
  town: Town,
  portions: number,
  what: Used = "food",
): Town => withLeft(town, Math.max(0, portionsOf(town, what) - portions), what)

/** The town with so many more. */
export const withMore = (town: Town, portions: number, what: Used): Town =>
  withLeft(town, portionsOf(town, what) + portions, what)

/** The town with just so many, in as many whole boxes as they fill. */
const withLeft = (town: Town, left: number, what: Used): Town => {
  const { [OPENED[what]]: _, ...rest } = town
  void _
  const opened = left % PORTIONS.box
  return {
    ...(rest as Town),
    stock: { ...town.stock, [what]: Math.floor(left / PORTIONS.box) },
    ...(opened > 0 && { [OPENED[what]]: opened }),
  }
}

/** Those who live here, without minding it any more if they are among these. */
const wellAgain = (
  residents: Town["residents"],
  what: Used,
  who: readonly string[],
): Town["residents"] =>
  RESCUED.reduce((all, each) => {
    const { [MINDED[what]]: before, ...one } = all[each] ?? {}
    return before && who.includes(each) ? { ...all, [each]: one } : all
  }, residents)

/** The town once these have had so many together on a day. */
export const withHad = (
  town: Town,
  what: Used,
  portions: number,
  who: readonly string[],
  day: number,
): Town => {
  const had = hadOf(town, what, day)
  const more = who.filter((id) => !had.includes(id))
  return {
    ...withFewer(town, portions, what),
    residents: wellAgain(town.residents, what, who),
    supplied: {
      ...(town.supplied?.day === day && town.supplied),
      ...{ day, [what]: [...had, ...more] },
    },
  }
}

/**
 * The town once so many portions of food are set out for these. Each does for two if need be, or for
 * more if there is a dinner to come, and if there are still too few the last of them get none.
 */
export const withEaten = (
  town: Town,
  portions: number,
  who: readonly string[],
  day: number,
  doesFor = 2,
): Town => {
  const eaten = Math.min(portions, portionsOf(town))
  return withHad(town, "food", eaten, who.slice(0, doesFor * eaten), day)
}
