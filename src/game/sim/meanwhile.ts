import type { LootId } from "@/src/outside/town/sim/place"

/*
 * What went on at the inn while somebody was out: who waits, who left, and what went out. It is
 * told with their news, once they are home and up.
 */

/**
 * How the inn was as somebody went out: who had a room, or waited for one, with whoever has
 * come since, and what was out already.
 */
export type Before = Readonly<{
  guests: Readonly<Record<string, string | null>>
  isDark?: true
  isFireLow?: true
  isAirBad?: true
  /** What the guests have taken along since, if there was no air left: see noAir.ts. */
  lost?: readonly LootId[]
}>
export type Meanwhile = Readonly<{
  /** How many stand at the desk now. */
  waits: number
  /** The phone rings now. */
  rings?: true
  /** The rooms of those who are gone, */
  left: readonly string[]
  /** and how many are who waited for one in vain. */
  gaveUp: number
  out: readonly ("power" | "fire" | "air")[]
  /** For how many hours the scrubber still runs by itself, if it does. */
  battery?: number
}>
