import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * What the list of the bank's valuer comes to: see valuer.ts.
 */

/** How much more the bank wants for a day, for what is on his list. */
export const valuedOn = (
  { valued }: Pick<GameState, "valued">,
  day: number,
  { troubles }: Config,
): number => (valued?.[day] ?? []).length * troubles.valuer.perGood

/** And for all days until this one, and with it. */
export const valuedUntil = (
  state: Pick<GameState, "valued">,
  day: number,
  config: Config,
): number =>
  Object.keys(state.valued ?? {})
    .map(Number)
    .filter((each) => each <= day)
    .reduce((sum, each) => sum + valuedOn(state, each, config), 0)
