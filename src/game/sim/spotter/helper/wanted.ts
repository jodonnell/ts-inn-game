import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import type { Thing } from "@/src/game/sim/refuge/state"
import { wantedOf } from "@/src/game/sim/refuge/wishes"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"

/** What of that this one would still take along: as much as the others asked for. */
export const stillWanted = (
  { refuge, town }: SpotterState,
  id: string,
  all: readonly LootId[],
): readonly LootId[] => {
  const carried = whatIn(town!.night!.packs[id] ?? [])
  const has = (thing: Thing) =>
    carried.reduce((sum, each) => {
      const [what, many] = GOOD_FOR[each] ?? []
      return what === thing ? sum + many! : sum
    }, 0)
  const asked = wantedOf(refuge)
  return all.filter((each) => {
    const [what] = GOOD_FOR[each] ?? []
    return what !== undefined && has(what) < (asked[what] ?? 0)
  })
}
