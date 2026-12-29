import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { StreetState } from "@/src/outside/town/sim/state"
import type { Point } from "@/src/shared/sim/places"
import type { Drone } from "./drone"

/*
 * A game of its own, to try out: one walks through the town and is hunted, and the other sees
 * it from a drone and tells them where to go. It is never saved.
 */

export type Hunt = Readonly<{
  /** Home, or lost: then it is over. */
  phase: "out" | "home" | "lost"
  /** What is still to be fetched, where it lies. */
  loot: readonly Point[]
  /** Which way the world is now: see layouts.ts. */
  layout: number
  /** Until when no phone rings again. */
  quietUntil: number
  drone: Drone
}>

export type SpotterState = StreetState & Readonly<{ yard: Yard; hunt: Hunt }>
