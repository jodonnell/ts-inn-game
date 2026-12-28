import { elsewhereOf, isOut } from "../sim/people"
import type { WholeState } from "../sim/state"

/*
 * What of the whole game is seen and heard where a window's own player is: at the inn or in the
 * street. The other place goes on meanwhile, and nothing of it is drawn or heard.
 */

/** The same for the same state, as each picture asks for it again. */
const remembered = (seen: (state: WholeState) => WholeState) => {
  const known = new WeakMap<WholeState, WholeState>()
  return (state: WholeState): WholeState => {
    const is = known.get(state) ?? seen(state)
    known.set(state, is)
    return is
  }
}

/** Without a street, for as long as this player isn't in it. */
export const streetOf = (id: string) =>
  remembered((state) => {
    if (!state.yard || isOut(state, id)) return state
    const { yard: _, town, ...rest } = state
    if (!town) return state
    const { night: __, ...others } = town
    void [_, __]
    return { ...rest, town: others }
  })

/** The inn without a friend who is out. */
export const innOf = (id: string) =>
  remembered((state) => {
    const players = state.players.filter(
      (each) => each.id === id || !isOut(state, each.id),
    )
    return players.length === state.players.length
      ? state
      : { ...state, players, ...elsewhereOf(state) }
  })
