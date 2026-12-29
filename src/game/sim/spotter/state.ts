import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import type { Refuge, RefugeState } from "@/src/game/sim/refuge/state"
import type { Drone } from "./drone"

/*
 * A game of its own, to try out: the few who hold out in the diner need things, as in the
 * refuge. Whoever says so at the door goes out for them, through a town that changes, and is hunted. The other sees it
 * from a drone, which they fly from a desk in there, and tells them where to go. It is never saved.
 */

export type Trace = Point & Readonly<{ at: number }>

export type Hunt = Readonly<{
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
  /** Where the walker was, and when, from the oldest on: see scent.ts. */
  scent: readonly Trace[]
  /** When what the nose follows was left, if it is on the trail. */
  trails: number | null
  drone: Drone
}>

/** What is each one's own in the diner, where both may talk to somebody at once. */
export type Own = Pick<Refuge, "ate" | "talk" | "shot">

/** The map says where each of its places is now. */
export type TwistedYard = Yard & Readonly<{ map: TwistedId }>
export type SpotterState = RefugeState &
  Readonly<{
    yard: TwistedYard
    hunt: Hunt
    /** By player id. What of it is in `refuge` too isn't used there: see seats.ts. */
    own: Readonly<Record<string, Own>>
  }>
