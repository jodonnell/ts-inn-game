import { spareFor } from "@/src/outside/combat/sim/raid/arms"
import {
  inHand,
  isFoundId,
  kitOf,
  type FoundId,
  type Held,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"

/** What a player holds and could hold, for what is shown of it. */
export type Hands = Readonly<{
  inHand: Held
  /** What a press puts in its place. */
  other: Held
  /** What else is in the backpack. */
  more: readonly FoundId[]
  loaded: number
  holds: number
  /** Rounds that are in no weapon, or null where that doesn't matter. */
  spare: number | null
  bandages: number
}>

export const handsOf = (
  fighter: Pick<Fighter, "found" | "rounds" | "gear">,
): Hands => {
  const kit = kitOf(fighter)
  const held = inHand(fighter)
  const other = held === "pistol" ? "knife" : "pistol"
  const arm = kit.arms.find(({ kind }) => kind === held)
  const isKnife = held === "knife"
  return {
    ...{ inHand: held, other },
    more: kit.arms.map(({ kind }) => kind).filter((kind) => kind !== held),
    loaded: isKnife ? 0 : (arm?.loaded ?? fighter.rounds),
    holds: isKnife
      ? 0
      : isFoundId(held)
        ? RAID.arms[held].holds
        : (fighter.gear?.rounds ?? RAID.pistol.holds),
    spare: isKnife
      ? null
      : isFoundId(held)
        ? spareFor(kit, held)
        : kit.cartridges,
    bandages: kit.bandages,
  }
}
