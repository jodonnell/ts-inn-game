import type { LootId } from "@/src/outside/town/sim/place"

/*
 * Whoever comes in to ask for a room says what they have for it: money, a box of food or water,
 * a day's work, or where something lies in the town. It is one's own to take or not. What they
 * have is there as soon as they get a key, and nobody holds a no against anybody.
 */

/** Where something is that is still there. */
export type Tip = Readonly<{ spot: string; what: LootId }>

/* ---- What is offered ---- */

/* ---- Tips ---- */

/* ---- What comes of it ---- */
