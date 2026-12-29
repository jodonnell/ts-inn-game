import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { StreetState } from "@/src/outside/town/sim/state"
import type { Drone } from "./drone"

/*
 * A game of its own, to try out: one walks through the town and is hunted, and the other sees
 * it from a drone and tells them where to go. It is never saved.
 */

export type Hunt = Readonly<{
  /** Home, or lost: then it is over. */
  phase: "out" | "home" | "lost"
  /** What is still to be fetched, by where it lies: see `HIDES`. */
  loot: readonly number[]
  /** When each gadget was last set off, by its id. */
  rang: Readonly<Record<string, number>>
  /** What the pilot has found out: how many things in each spot, and for how long they looked for the next. */
  known: Readonly<Record<string, Readonly<{ shown: number; took: number }>>>
  /** The spot that they look into now. */
  scouts: string | null
  /** The town changes no sooner than that. */
  shiftsFrom: number
  /** For how many steps the walker has been between its places. */
  between: number
  drone: Drone
}>

/** The map says where each of its places is now. */
export type TwistedYard = Yard & Readonly<{ map: TwistedId }>
export type SpotterState = StreetState &
  Readonly<{ yard: TwistedYard; hunt: Hunt }>
