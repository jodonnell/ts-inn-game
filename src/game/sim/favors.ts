import { MINUTES_PER_DAY } from "@/src/sim/clock"

/*
 * A guest who stays for a while asks for a small thing, such as a comb, as somebody comes near.
 * Then there is a day to find one. It is given to them out of the storeroom or a backpack. They
 * are happier for it and pay more as they leave. Who never gets it gets over it. One asks at a
 * time, one on a day at most, and nobody twice.
 */

export const FAVORS = {
  /** How near one is for them to speak up, and for E to hand it over, in tiles. */
  near: 1.9,
  /** Between these they ask, in minutes after midnight. */
  asks: { from: 7 * 60, to: 21 * 60 },
  /** They are there for so many minutes more at least. */
  staysFor: 20 * 60,
  /** How long there is for it, in minutes. */
  lasts: MINUTES_PER_DAY,
  /** What they add to their bill for it. */
  pays: { comb: 15, soap: 15, book: 25, blanket: 35, wine: 40 },
} as const

export type SmallThing = keyof typeof FAVORS.pays

export type Favor = Readonly<{
  guest: string
  what: SmallThing
  /** Since which step somebody knows of it. */
  since: number
  /** How it went, once it is over, */
  over?: "got" | "never"
  /** and since which step they have said something about that. */
  said?: number
}>
