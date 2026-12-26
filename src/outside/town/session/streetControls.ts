import type { InputSource } from "@/src/shared/session/devices"
import type { Night } from "@/src/outside/town/sim/state"
import {
  createFightControls,
  type FightControls,
  type FightEyes,
  type FightOptions,
} from "@/src/outside/combat/session/fightControls"
import { createPocket, type Pocket } from "./pocket"

/** What the controls have to know of the street on the screen. */
export type StreetEyes = Pick<FightEyes, "aimAt"> &
  Readonly<{
    look: () =>
      | (NonNullable<ReturnType<FightEyes["look"]>> &
          Readonly<{ night?: Night }>)
      | null
  }>

export type StreetControls = Omit<FightControls, "begin"> &
  Readonly<{
    /** From now on the street is on the screen. Returns what ends that. */
    begin: (eyes: StreetEyes) => () => void
    /** What one does with what one has found: see pocket.ts. */
    pocket: Pocket
  }>

/** A player's controls out in the street: those of a fight, and what one does with what one finds. */
export const createStreetControls = (
  base: InputSource,
  options: Omit<FightOptions, "opened"> = {},
): StreetControls => {
  let eyes: StreetEyes | null = null
  const pocket = createPocket(() => eyes?.look(), options)
  const fight = createFightControls(base, { ...options, opened: pocket })
  return {
    ...fight,
    begin(next) {
      eyes = next
      const end = fight.begin(next)
      return () => {
        end()
        if (eyes === next) eyes = null
      }
    },
    pocket,
    dispose() {
      pocket.dispose()
      fight.dispose()
    },
  }
}
