import type { Refuge } from "@/src/game/sim/refuge/state"
import type { Own, SpotterState } from "./state"

/*
 * Who does what. Both live in the diner, and whoever goes out by its door walks: they are the
 * first of the players from then on, and the other one flies the drone from the desk in there.
 */

export const walkerOf = ({ players }: Pick<SpotterState, "players">): string =>
  players[0].id
export const pilotIn = ({
  players,
}: Pick<SpotterState, "players">): string | undefined => players[1]?.id

/** Whether somebody flies now. */
export const isFlying = (state: SpotterState, id: string): boolean =>
  state.refuge.phase === "out" && pilotIn(state) === id

/** With this one as the first of them. */
export const withWalker = (state: SpotterState, id: string): SpotterState => ({
  ...state,
  players: state.players.toSorted(
    (one, other) => Number(other.id === id) - Number(one.id === id),
  ),
})

const HUNGRY = "you.hungry"
export const FED: Own = { ate: true }

/** The round as one of them has it, as if there were nobody else: what the refuge's rules go by. */
export const asOne = (state: SpotterState, id: string): SpotterState => {
  const { refuge, own } = state
  const { ate, talk, shot } = own[id] ?? FED
  const report = refuge.report.filter((each) => each !== HUNGRY)
  if (refuge.phase === "morning" && !ate) report.push(HUNGRY)
  return {
    ...{ ...state, players: [{ id }] },
    refuge: {
      ...{ ...refuge, ate, report },
      ...(talk && { talk }),
      ...(shot && { shot }),
    },
  }
}

const isShared = ({ talk: _, shot: __, ...rest }: Refuge): Refuge => {
  void [_, __]
  return rest
}
/** What has become of all after one of them did something in it: the other way round. */
export const ofBoth = (
  one: SpotterState,
  { players }: Pick<SpotterState, "players">,
): SpotterState => {
  const { refuge, own } = one
  const { ate, talk, shot } = refuge
  const mine: Own = { ate, ...(talk && { talk }), ...(shot && { shot }) }
  return {
    ...{ ...one, players, refuge: isShared(refuge) },
    own: { ...own, [one.players[0].id]: mine },
  }
}

/** Nobody talks any more, and what they have eaten stays. */
export const silent = (own: SpotterState["own"]): SpotterState["own"] =>
  Object.fromEntries(Object.entries(own).map(([id, { ate }]) => [id, { ate }]))
