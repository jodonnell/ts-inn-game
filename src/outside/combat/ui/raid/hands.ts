import { inHand, spareFor } from "@/src/outside/combat/sim/raid/arms"
import { kitOf, type FoundId } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"

export type AnyArm = FoundId | "pistol"

/** What a player holds and could hold, for what is shown of it. */
export type Hands = Readonly<{
  inHand: AnyArm
  /** What a press puts in its place, if anything. */
  other: AnyArm | null
  /** What else is in the backpack. */
  more: readonly FoundId[]
  loaded: number
  holds: number
  /** Rounds that are in no weapon, or null where that doesn't matter. */
  spare: number | null
  bandages: number
}>

export const handsOf = (fighter: Pick<Fighter, "found" | "rounds">): Hands => {
  const kit = kitOf(fighter)
  const held = inHand(fighter)
  const second = fighter.found?.second ?? null
  const arm = kit.arms.find(({ kind }) => kind === held)
  const isMop = held === "mop"
  return {
    ...{ inHand: held ?? "pistol", other: held ? "pistol" : second },
    more: kit.arms.map(({ kind }) => kind).filter((kind) => kind !== second),
    loaded: isMop ? 0 : (arm?.loaded ?? fighter.rounds),
    holds: isMop ? 0 : held ? RAID.arms[held].holds : YARD.pistol.rounds,
    spare: held && !isMop ? spareFor(kit, held) : null,
    bandages: kit.bandages,
  }
}
