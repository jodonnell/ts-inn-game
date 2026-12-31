import {
  isFoundId,
  type FoundId,
  kitOf,
  NO_ROUNDS,
  outfitted,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { ROUNDS } from "./gives"
import { whatIn } from "./packing"
import type { LootId } from "./place"
import type { Night } from "./state"
import type { Street } from "./stepStreet"

/*
 * What of a backpack is to fight with: whoever takes a weapon out of a cupboard has it at
 * hand, and whoever puts it back hasn't any more. Rounds go into their pockets at once.
 */

export const isArm = (what: LootId): what is FoundId => isFoundId(what)
export const isRounds = (what: LootId): what is keyof Rounds => what in ROUNDS

/** The street with all having at hand what is in their backpacks by now. */
export const armed = (
  { yard, night }: Street,
  /** The rounds that each gets besides. */
  gets: Readonly<Record<string, Rounds>> = {},
): Street => {
  const packs = { ...night.packs }
  const fighters: Record<string, Fighter> = { ...yard.fighters }
  let isSame = true
  for (const id in fighters) {
    const pack = packs[id] ?? []
    const all = whatIn(pack)
    const loose = all.filter(isRounds)
    const more = { ...NO_ROUNDS, ...gets[id] }
    for (const each of loose) more[each] += ROUNDS[each]
    if (loose.length > 0) packs[id] = pack.filter(({ what }) => !isRounds(what))
    const bandages = all.filter((each) => each === "bandage").length
    const next = outfitted(
      fighters[id],
      { arms: all.filter(isArm), bandages },
      more,
    )
    if (next === fighters[id] && loose.length === 0) continue
    fighters[id] = next
    isSame = false
  }
  if (isSame) return { yard, night }
  return { yard: { ...yard, fighters }, night: { ...night, packs } }
}

/** What is in the backpacks once those who have used a bandage in this step have one less. */
export const withoutUsed = (
  packs: Night["packs"],
  before: Readonly<Record<string, Fighter>>,
  after: Readonly<Record<string, Fighter>>,
): Night["packs"] => {
  const used = Object.keys(before).filter(
    (id) => kitOf(after[id]).bandages < kitOf(before[id]).bandages,
  )
  if (used.length === 0) return packs
  const less = used.map((id) => [
    id,
    packs[id].toSpliced(whatIn(packs[id]).indexOf("bandage"), 1),
  ])
  return { ...packs, ...(Object.fromEntries(less) as Night["packs"]) }
}
