import type { Config } from "../config"
import { deskOf } from "../standing"
import { nearestInReach } from "../reach"
import { withChanged } from "../shared"
import type { GameState, Player } from "../state"
import { middleOf, type Place, type World } from "../world"
import { underWay } from "./deeds"

/*
 * The black-edged card on the front desk, on the day on which Lyle doesn't come for a reason
 * that is true. It is read once, by whoever says whether he is paid for the day.
 */

/** Who says what is on it, in place of a guest. */
export const CARD = "card"

/** What a tap does there. */
export type CardTap = Readonly<{ kind: "readCard" }>

/** Whether it lies there, and nobody has answered it yet. */
export const isCardThere = (state: Pick<GameState, "stories">): boolean => {
  const day = underWay(state, "sally-2")
  return (
    day !== undefined &&
    !day.did.includes("lylePaid") &&
    !day.did.includes("lyleUnpaid")
  )
}

/** Where it lies. */
export const cardAt = (world: World): Place | undefined => {
  const desk = deskOf(world)
  return desk ? middleOf(desk) : undefined
}

export const cardTapOf = (
  world: World,
  state: GameState,
  place: Place,
  config: Config,
): CardTap | null => {
  if (!isCardThere(state)) return null
  const near = nearestInReach(place, [{ ...deskOf(world)!, id: CARD }], config)
  return near ? { kind: "readCard" } : null
}

/** The state in which a player reads it, unless somebody else does. */
export const readCard = <T extends Pick<GameState, "players" | "stories">>(
  state: T,
  { id: playerId }: Player,
  since: number,
): T => {
  const isRead = state.players.some(({ talk }) => talk?.guest === CARD)
  if (isRead || !isCardThere(state)) return state
  const talk = { guest: CARD, line: "cardOfLyle", since } as const
  return {
    ...state,
    players: withChanged(state.players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}
