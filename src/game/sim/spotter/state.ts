import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import type { Refuge, RefugeState } from "@/src/game/sim/refuge/state"
import type { Drone } from "./drone"
import type { Lock } from "./lock"

/*
 * A game of its own, to try out: the few who hold out in the diner need things, as in the
 * refuge. Whoever says so at the door goes out for them, through a town that changes, and is hunted. The other sees it
 * from a drone, which they fly from a desk in there, and tells them where to go. It is never saved.
 */

export type Trace = Point & Readonly<{ at: number }>

/** On a lane, and since when it is shut, if it is. */
export type Trap = Point & Readonly<{ shut?: number }>

/** On its way along a lane: see car.ts. */
export type Car = Point &
  Readonly<{
    way: number
    /** Both ends of the stretch of the lane that it is on */
    from: Point
    to: Point
    /** Since when it is about */
    came: number
    /** How sure it is that the walker is in its light, up to a hundred */
    sure?: number
    /** It has seen them, and stands there since then, with its lights that way. */
    stops?: Readonly<{
      since: number
      at: Point
      aim: number
      /** Since when those who were in it are out, and when one of them saw the walker last: see crew.ts. */
      out?: number
      saw?: number
    }>
    /** It is on its way out of the town after that, and stops for nobody any more. */
    leaves?: number
  }>

/** Beside a lane, or since when it runs which way */
export type Animal = Point & Readonly<{ since?: number; way?: number }>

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
  /** What only the pilot sees: see unseen.ts. */
  traps: readonly Trap[]
  /** Where the slow one is, if it is there, */
  slow: Point | null
  /** and from when on it comes, if it isn't. */
  slowFrom: number
  car: Car | null
  /** What the walker has thrown down, and when: see smoke.ts. */
  smoke: (Point & Readonly<{ since: number }>) | null
  /** Until this step the walker sees the slow one too, by what they have thrown. */
  slowShownTo: number
  /** From when on one comes, if there is none. */
  carFrom: number
  animals: readonly Animal[]
  /** Of the diner's door, behind who has gone out for a pilot. */
  lock: Lock | null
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
