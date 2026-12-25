/*
 * What Priscilla Oake gives away in the evening and wants back in the morning: see
 * priscilla.ts. They are carried and put down like all else, see litter.ts, by players and
 * by the guests who help themselves. The state has those that are out of her room.
 */

/** In the order in which she parts with them. */
export const KEEPSAKES = [
  ...(["teapot", "hatbox", "clock", "portrait", "candlestick"] as const),
] as const
export type Keepsake = (typeof KEEPSAKES)[number]

const PREFIX = "keepsake-"

/** There is one of each, so what it is makes its id. */
export const keepsakeIdOf = (kind: Keepsake): string => `${PREFIX}${kind}`

/** What one is by its id, or undefined for anything else. */
export const keepsakeOf = (id: string): Keepsake | undefined =>
  KEEPSAKES.find((kind) => keepsakeIdOf(kind) === id)
