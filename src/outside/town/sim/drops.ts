import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import { NIGHT } from "./numbers"
import { gapFor } from "./packing"
import type { LootId } from "./place"
import type { Night } from "./state"

/*
 * What lies where somebody with a handgun fell: mostly rounds. Those are taken up by walking
 * over them, and all else by a press.
 */

export type Drop = Point & Readonly<{ what: LootId }>

const AMMO: ReadonlySet<LootId> = new Set(["cartridges", "shells", "nails"])

/** What this one has on them, which goes by who they are and not by when they fall. */
export const dropOf = (seed: number, id: string): LootId | null => {
  let left = chance(seed, `${id} drops`, 0, 100)
  for (const { what, share } of NIGHT.drops.of) {
    if (left < share) return what
    left -= share
  }
  return null
}

/** The night with what those left behind who fell in this step. */
export const withFallen = (night: Night, before: Yard, after: Yard): Night => {
  if (before.foes === after.foes) return night
  const fallen: [string, Drop][] = []
  for (const id in before.foes) {
    const { kind, x, y } = before.foes[id]
    if (after.foes[id] || kind !== "glazed") continue
    const what = dropOf(night.seed, id)
    if (what) fallen.push([id, { x, y, what }])
  }
  if (fallen.length === 0) return night
  return {
    ...night,
    drops: { ...night.drops, ...Object.fromEntries(fallen) },
  }
}

/** The nearest that somebody can take up from where they are, by its id, or null. */
export const dropBeside = (
  { drops }: Pick<Night, "drops">,
  fighter: Fighter | undefined,
  reach: number = NIGHT.drops.reach,
  isFine: (drop: Drop) => boolean = () => true,
): string | null => {
  if (!drops || !fighter || !isUp(fighter)) return null
  let best: string | null = null
  let least = reach
  for (const id in drops) {
    const far = farBetween(drops[id], fighter)
    if (far < least && isFine(drops[id])) [best, least] = [id, far]
  }
  return best
}

const taking = (night: Night, id: string, at: string): Night => {
  const { [at]: drop, ...others } = night.drops!
  const pack = night.packs[id]
  const gap = gapFor(pack, night.places, drop.what)
  if (!gap) return night
  const { drops: _, ...rest } = night
  void _
  return {
    ...rest,
    packs: { ...night.packs, [id]: [...pack, gap] },
    ...(Object.keys(others).length > 0 && { drops: others }),
  }
}

/** The night once each has taken up what they walk over, or press for. */
export const takingDrops = (
  night: Night,
  fighters: Yard["fighters"],
  /** Who presses, and does nothing else by that. */
  presses: readonly string[],
): Night => {
  let now = night
  for (const id in fighters) {
    if (!now.drops) return now
    const own = fighters[id]
    const under = dropBeside(now, own, NIGHT.drops.under, ({ what }) =>
      AMMO.has(what),
    )
    if (under !== null) now = taking(now, id, under)
    const beside = presses.includes(id) ? dropBeside(now, own) : null
    if (beside !== null) now = taking(now, id, beside)
  }
  return now
}
