import { metalFor, offersOf } from "@/src/game/sim/bench"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { toBuildWith } from "./lacks"

/* What somebody would have the armorer make. */

/** So much money stays at the inn. */
const KEEPS = 40

/** What to say at his panel to have the next thing made, or null if nothing is worth it now. */
export const madeNext = (state: WholeState, id: string): string | null => {
  const spare = metalFor(state.town!, id) - (toBuildWith(state).metal ?? 0)
  const wanted = offersOf(
    worldOf(innWorld, state),
    state,
    id,
    TOWN_CONFIG,
  ).find(
    ({ kind, lacks, price, metal }) =>
      // There are always some rounds for the pistol, which they shoot well with.
      kind !== "rounds" &&
      lacks === null &&
      moneyOf(state) >= price + KEEPS &&
      metal <= Math.max(0, spare),
  )
  return wanted?.choice ?? null
}
