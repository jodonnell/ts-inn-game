import { isArm } from "@/src/outside/town/sim/arming"
import { whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { Kept } from "@/src/outside/town/sim/state"

/*
 * What is true of each player on both sides of the front door. What only one side needs is
 * there: where they stand in the inn, or what they do in a fight.
 */

export type Person = Kept &
  Readonly<{
    /** Each is at the inn or in the street on their own. */
    at: "inn" | "street"
    hearts: number
    /**
     * How many of their blue hearts are whole. It is missing for who has none yet. Nothing but the
     * armorer mends one.
     */
    blue?: number
  }>

export type People = Readonly<Record<string, Person>>

export const armsIn = (pack: Pack): Kept["arms"] => whatIn(pack).filter(isArm)
