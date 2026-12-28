import type { Town } from "./state"

/*
 * What there is to eat, and what is eaten of it. All that anybody eats of what was brought home is
 * counted here, in portions, so that it can go by heads one day.
 */

/** How many are in a box, and how many a breakfast for everybody takes. */
export const PORTIONS = { box: 4, thin: 2, proper: 4 } as const

/** All that is left, with what is left of an open box. */
export const portionsOf = ({
  stock,
  opened = 0,
}: Pick<Town, "stock" | "opened">): number => stock.food * PORTIONS.box + opened

/** Whether everybody has had something to eat on this day. */
export const isFed = ({ supplied }: Pick<Town, "supplied">, day: number) =>
  supplied?.day === day && supplied.food === true

/** The town with so many fewer, or without any if there are less. An open box goes first. */
export const withFewer = (town: Town, portions: number): Town => {
  const { opened: _, ...rest } = town
  void _
  const left = Math.max(0, portionsOf(town) - portions)
  const opened = left % PORTIONS.box
  return {
    ...rest,
    stock: { ...town.stock, food: Math.floor(left / PORTIONS.box) },
    ...(opened > 0 && { opened }),
  }
}

/** The town once everybody has eaten so many together on a day. */
export const withEaten = (town: Town, portions: number, day: number): Town => ({
  ...withFewer(town, portions),
  supplied: {
    ...(town.supplied?.day === day && town.supplied),
    ...{ day, food: true },
  },
})
