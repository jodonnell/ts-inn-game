import type { Carried } from "@/src/outside/combat/sim/raid/noises"
import { FOUND, takenUp } from "./gives"
import { NIGHT } from "./numbers"
import { whatIn, type Pack } from "./packing"
import type { Night } from "./state"

/* What it does to somebody out there what they have in their backpack: the fuller it is, the further their steps are heard, and some of it has them found sooner. */

const { every, louder, draws, most } = NIGHT.carrying

/** How loud a backpack is, in steps: 0 is as quiet as an empty one, and `most` is a full one. */
export type Loudness = Readonly<{ is: number; most: number }>

const stepsIn = (pack: Pack) => Math.floor(takenUp(whatIn(pack)) / every)

export const loudnessOf = (pack: Pack, places: number): Loudness => ({
  is: stepsIn(pack),
  most: Math.floor(places / every),
})

/** How far off those who hunt guess where somebody with this is, in percent. */
const straysWith = (pack: Pack) => {
  const all = whatIn(pack).filter((each) => FOUND[each].draws).length
  return 100 - Math.min(most, all * draws)
}

const known = new WeakMap<Night["packs"], Carried>()
/** What those who are after them notice of what each carries. Worked out once for the same backpacks. */
export const carriedBy = ({ packs }: Pick<Night, "packs">): Carried => {
  const before = known.get(packs)
  if (before) return before
  const all = Object.fromEntries(
    Object.entries(packs).map(([id, pack]) => [
      id,
      { loud: 100 + stepsIn(pack) * louder, strays: straysWith(pack) },
    ]),
  )
  known.set(packs, all)
  return all
}
