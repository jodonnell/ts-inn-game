import type { WholeState } from "@/src/game/sim/state"
import { packAtHome } from "@/src/game/sim/storeroom"
import { isArm } from "@/src/outside/town/sim/arming"
import { inCells, partingOf } from "@/src/outside/town/sim/chest"
import type { LootId } from "@/src/outside/town/sim/place"
import { toBuildWith } from "./lacks"

/* What somebody would sell, as the inn has no use for it. */

/** What one keeps so many of, for guests to ask for, or for a feast. All else but what is to be built with is sold. */
const KEEPS: Readonly<Partial<Record<LootId, number>>> = {
  ...{ comb: 1, soap: 1, book: 1, blanket: 1, wine: 1 },
  ...{ food: 9, water: 9, fuel: 9, littleFuel: 9 },
  ...{ medicine: 1, flour: 1, coffee: 1, tins: 1, trophy: 1 },
}
/** For what the armorer makes, once he is there. */
const FOR_WARES: Readonly<Partial<Record<LootId, number>>> = {
  metal: 2,
  wood: 1,
}

/** The choices that sell all of it, in the order in which one would. */
export const surplusOf = (state: WholeState, id: string): readonly string[] => {
  const town = state.town!
  const left: Partial<Record<LootId, number>> = { ...KEEPS }
  const needed = [toBuildWith(state), town.residents.armorer ? FOR_WARES : {}]
  for (const each of needed)
    for (const [what, many] of Object.entries(each) as [LootId, number][])
      left[what] = (left[what] ?? 0) + many
  const all = [
    ...inCells(town.chest).map((what, at) => ({ what, at, isThere: true })),
    ...packAtHome(town, id).map(({ what }, at) => ({
      what,
      at,
      isThere: false,
    })),
  ]
  return all.flatMap(({ what, at, isThere }) => {
    if (what === null || isArm(what)) return []
    if ((left[what] ?? 0) > 0) {
      left[what] = left[what]! - 1
      return []
    }
    return [partingOf("sell", what, at, isThere)]
  })
}
