import type { Config } from "./config"
import { eveningsShort } from "./money"

/*
 * What the bank writes on an evening on which it isn't paid. It is as rude as there have been
 * such evenings in a row.
 */

export type LetterId = 1 | 2 | 3

/** What there is on the evening of a day, if anything. */
export const letterOn = (
  state: Parameters<typeof eveningsShort>[0],
  day: number,
  config: Config,
): LetterId | null => {
  const evenings = eveningsShort(state, day, config)
  return evenings === 0 ? null : (Math.min(evenings, 3) as LetterId)
}
