import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import type { Town } from "@/src/game/sim/state"

/* What the slip says of where something lies: see barter.ts. */

export type TipShown = Readonly<{ what: LootId; place: string | null }>

export const tipsOf = ({ map: id, tips = [] }: Town): readonly TipShown[] => {
  const map = mapOf(id)
  return tips.map(({ spot, what }) => {
    const there = map.spots.find((each) => each.id === spot)
    return { what, place: there ? placeNameOf(map, there) : null }
  })
}
