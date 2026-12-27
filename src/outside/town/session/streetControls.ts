import type { InputSource } from "@/src/shared/session/devices"
import type { Night } from "@/src/outside/town/sim/state"
import {
  createFightControls,
  type FightControls,
  type FightEyes,
  type FightOptions,
} from "@/src/outside/combat/session/fightControls"
import { createPocket, type Looks, type Pocket } from "./pocket"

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
    /** From now on the inn is on the screen while the street isn't. Returns what ends that. */
    atHome: (look: () => Looks | null) => () => void
    /** What one does with what one has found: see pocket.ts. */
    pocket: Pocket
  }>

/** A player's controls out in the street: those of a fight, and what one does with what one finds. */
export const createStreetControls = (
  base: InputSource,
  options: Omit<FightOptions, "opened"> = {},
): StreetControls => {
  let eyes: StreetEyes | null = null
  let home: (() => Looks | null) | null = null
  const pocket = createPocket(() => (eyes ? eyes.look() : home?.()), options)
  const fight = createFightControls(base, { ...options, opened: pocket })
  return {
    ...fight,
    update() {
      fight.update()
      // In the street the fight does that itself.
      if (!eyes && home) pocket.update()
    },
    takeInput(told) {
      const input = fight.takeInput(told)
      const taken = !eyes && home ? pocket.take() : null
      if (!taken) return input
      return {
        ...{ ...input, choice: taken.choice },
        ...{ interactPressed: false, interactHeld: false },
        ...(taken.isWay && { moveX: 0, moveY: 0 }),
      }
    },
    atHome(look) {
      home = look
      return () => {
        if (home === look) home = null
      }
    },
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
