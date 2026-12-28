import { heardFrom } from "@/src/outside/combat/sim/raid/hearing"
import type { Ground } from "@/src/outside/combat/sim/raid/ground"
import { FOUND } from "@/src/outside/town/sim/gives"
import { OWN_PACK } from "@/src/outside/town/sim/searching"
import type { Street } from "@/src/outside/town/sim/stepStreet"
import { isArm } from "@/src/outside/town/sim/arming"
import { hasFuel } from "@/src/outside/town/sim/firstTrip"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Freed, Night } from "@/src/outside/town/sim/state"
import { worthOf } from "./townHud"

/* How much somebody out there has to lose, and what of the music is heard for it. */

/** The stems of each piece that is heard outside, by scripts/make-riffs.mjs. */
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
const MOST = 350
const DEAR_COUNTS = 0.9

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
    isBrought(night.captive) ||
    isBrought(night.stray)
  const worth = Math.min(1, worthOf(found) / MOST)
  return { much: isDear ? Math.max(DEAR_COUNTS, worth) : worth, isDear }
}

/** All that the music goes by, as it is now. */
export type Moment = Stakes &
  Readonly<{
    /**
     * Somebody is after one, and is heard doing it: the music gives away nobody whom one
     * couldn't know of.
     */
    isHunted: boolean
    /** What one looks into, how much of it is uncovered, and whether the last of that is rare. */
    search: Readonly<{ spot: string; shown: number; isRare: boolean }> | null
    /** The night's */
    seed: number
  }>

const searchOf = (night: Night, id: string): Moment["search"] => {
  const spot = night.searches[id]?.spot
  if (spot === undefined || spot === OWN_PACK) return null
  const shown = night.uncovered[spot]?.shown ?? 0
  const last = night.lies[spot]?.[shown - 1]
  const rarity = last && FOUND[last].rarity
  return { spot, shown, isRare: rarity === "rare" || rarity === "odd" }
}

export const momentOf = (
  ground: Ground,
  { yard, night }: Street,
  now: number,
  id: string,
): Moment => ({
  ...stakesOf(night, id),
  isHunted: heardFrom(ground, yard, now, yard.fighters[id]).some(
    ({ id: foe }) => yard.foes[foe].mind?.mood === "chases",
  ),
  search: searchOf(night, id),
  seed: night.seed,
})

/** From how much on each begins to be heard, and from where on all of it is. */
const COMES_IN = {
  pulse: [0, 0.3],
  break: [0.25, 0.6],
  chase: [0.6, 1],
} as const satisfies Partial<Record<Stem, readonly [number, number]>>

/** From how much on it gets fierce, and by how much louder than usual each is in the end. */
const FIERCE = [0.75, 1] as const
const FIERCER = { pulse: 0.3, break: 0.35, chase: 0.8 }

/** How loud each stem is, as a share of its usual loudness: more than all of it with a fortune. */
export const loudnessFor = ({
  much,
  isDear,
}: Stakes): Readonly<Record<Stem, number>> => {
  const share = ([from, to]: readonly [number, number]) =>
    Math.min(1, Math.max(0, (much - from) / (to - from)))
  const comes = (stem: keyof typeof COMES_IN) =>
    share(COMES_IN[stem]) * (1 + FIERCER[stem] * share(FIERCE))
  return {
    dread: 1,
    pulse: comes("pulse"),
    break: comes("break"),
    chase: comes("chase"),
    lure: isDear ? 1 : 0,
  }
}
