import type { Town, WholeState } from "./state"

/*
 * Guests of an inn that has to live on what is brought home don't ring for coffee, a towel
 * and the like: nobody has the time to bring them. Once there is a hot dinner they do again.
 * What they order from the kitchen to their room is off by TOWN_CONFIG.
 */

/** Without calls for what is wanted in a room. Who phones for a room or with luggage gets through. */
export const withoutLuxuries = (state: WholeState, town: Town): WholeState => {
  const { calls, rings, ...phone } = state.phone
  if (town.luxuries || calls.length === 0) return state
  const isForThat = calls.some(({ by }) => by === rings?.by)
  return {
    ...state,
    phone: {
      ...{ ...phone, calls: [] },
      ...(rings && !isForThat && { rings }),
    },
  }
}
