import { spareFor } from "@/src/outside/combat/sim/raid/arms"
import { numbersOf } from "@/src/outside/combat/sim/raid/weapons"
import {
  inHand,
  isFoundId,
  kitOf,
  type FoundId,
  type Held,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"

/** One of the places at the bottom of the screen, by the key that takes it in hand. */
export type Slot = Readonly<{
  arm: Held
  isHeld: boolean
  /** What the same key takes in hand if it is pressed once more. */
  other?: FoundId
  /** Rounds in it, how many it can hold, and those in one's pockets, if it takes any. */
  loaded?: number
  holds?: number
  spare?: number
}>

/** What a player has to fight with: the pistol, the knife, and what they have found, if anything. */
export const handsOf = (
  fighter: Pick<Fighter, "found" | "rounds" | "gear">,
): readonly Slot[] => {
  const kit = kitOf(fighter)
  const held = inHand(fighter)
  const kinds = kit.arms.map(({ kind }) => kind)
  const third = isFoundId(held) ? held : (fighter.found?.second ?? kinds.at(0))
  const arm = kit.arms.find(({ kind }) => kind === third)
  const other = kinds.find((kind) => kind !== third)
  return [
    {
      ...{ arm: "pistol", isHeld: held === "pistol" },
      loaded: fighter.rounds,
      holds: fighter.gear?.rounds ?? RAID.pistol.holds,
      spare: kit.cartridges,
    },
    {
      ...{ arm: "knife", isHeld: held === "knife" },
    },
    ...(arm
      ? [
          {
            ...{ arm: arm.kind, isHeld: held === arm.kind },
            ...(other && { other }),
            loaded: arm.loaded,
            holds: numbersOf(arm.kind).holds,
            spare: spareFor(kit, arm.kind),
          },
        ]
      : []),
  ]
}
