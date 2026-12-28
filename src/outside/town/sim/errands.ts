import {
  fightingOf,
  type FightingInputs,
} from "@/src/outside/combat/sim/yard/input"
import { isAtSpot } from "./searching"
import type { TownMap } from "./place"
import type { Errand } from "./state"
import type { Street } from "./stepStreet"

/*
 * What somebody of the inn would like to have taken to a place in the town, and left there. Who
 * wants that, and what comes of it, is up to the game at the inn.
 */

/** What a player can leave where they are, before all else that E does there, or null. */
export const errandBeside = (
  map: TownMap,
  { yard, night }: Street,
  id: string,
): Errand | null => {
  const own = yard.fighters[id]
  if (!own || !night.errands || night.searches[id]) return null
  return (
    night.errands.find(({ what, spot, leftAt }) => {
      const there = map.spots.find((each) => each.id === spot)
      return (
        leftAt === undefined &&
        there !== undefined &&
        night.packs[id]?.some((each) => each.what === what) &&
        isAtSpot(map, own, there)
      )
    }) ?? null
  )
}

/** The street with what is left now, and what players do besides. */
export const stepErrands = (
  map: TownMap,
  street: Street,
  inputs: FightingInputs,
  now: number,
): Readonly<{ street: Street; inputs: FightingInputs }> => {
  if (!street.night.errands || street.yard.phase.kind === "lost")
    return { street, inputs }
  let next = street
  const others: Record<string, FightingInputs[string]> = { ...inputs }
  for (const id of Object.keys(street.yard.fighters)) {
    const input = fightingOf(inputs, id)
    const errand = input.interactPressed && errandBeside(map, next, id)
    if (!errand) continue
    const { night } = next
    const pack = night.packs[id]
    const at = pack.findIndex(({ what }) => what === errand.what)
    next = {
      ...next,
      night: {
        ...night,
        packs: { ...night.packs, [id]: pack.toSpliced(at, 1) },
        errands: night.errands!.map((each) =>
          each === errand ? { ...each, leftAt: now } : each,
        ),
      },
    }
    others[id] = { ...input, interactPressed: false, interactHeld: false }
  }
  return { street: next, inputs: others }
}
