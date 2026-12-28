import { isArm } from "@/src/outside/town/sim/arming"
import { hasFuel } from "@/src/outside/town/sim/firstTrip"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Freed, Night } from "@/src/outside/town/sim/state"
import { worthOf } from "./townHud"

/* How much somebody out there has to lose, and what of the music is heard for it. */

/** The stems of each piece that is heard outside, by erlking.mjs and lacrimosa.mjs in scripts/riffs. */
export const STEMS = ["dread", "pulse", "break", "chase", "lure"] as const
export type Stem = (typeof STEMS)[number]

export type Stakes = Readonly<{
  /** From 0, with nothing to lose, to 1 */
  much: number
  /** They have what they came for, or somebody whom they bring home. */
  isDear: boolean
}>

/** There is only one of each. */
const DEAR: readonly LootId[] = ["trophy", "burner"]
/** What is as much as it gets, in money, and how much what is dear counts at least. */
const MOST = 250
const DEAR_COUNTS = 0.75

const isBrought = (each: Freed | undefined) =>
  each?.does === "follows" || each?.does === "ducks"

export const stakesOf = (night: Night, id: string): Stakes => {
  // What one goes out with was there before.
  const found = whatIn(night.packs[id] ?? []).filter(
    (each) => !isArm(each) && each !== "bandage",
  )
  const isDear =
    found.some((each) => DEAR.includes(each)) ||
    (night.first !== undefined && hasFuel(night, id)) ||
    isBrought(night.baker) ||
    isBrought(night.stray)
  const worth = Math.min(1, worthOf(found) / MOST)
  return { much: isDear ? Math.max(DEAR_COUNTS, worth) : worth, isDear }
}

/** From how much on each begins to be heard, and from where on all of it is. */
const COMES_IN = {
  pulse: [0, 0.3],
  break: [0.25, 0.6],
  chase: [0.6, 1],
} as const satisfies Partial<Record<Stem, readonly [number, number]>>

/** How loud each stem is, as a share of its usual loudness. */
export const loudnessFor = ({
  much,
  isDear,
}: Stakes): Readonly<Record<Stem, number>> => {
  const share = ([from, to]: readonly [number, number]) =>
    Math.min(1, Math.max(0, (much - from) / (to - from)))
  return {
    dread: 1,
    pulse: share(COMES_IN.pulse),
    break: share(COMES_IN.break),
    chase: share(COMES_IN.chase),
    lure: isDear ? 1 : 0,
  }
}
