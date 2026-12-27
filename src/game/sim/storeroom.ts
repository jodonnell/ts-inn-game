import { isArm } from "@/src/outside/town/sim/arming"
import type { Store } from "@/src/outside/town/sim/chest"
import { placesIn } from "@/src/outside/town/sim/gives"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Town } from "./state"

/*
 * What was brought home: in the chest, or at a place of its own, which only a few things have.
 * What doesn't fit into the chest stays in the backpack of whoever has it.
 */

/** What somebody has in their backpack by day: at least what they fight with. */
export const packAtHome = (
  { packs, kept, owns }: Pick<Town, "packs" | "kept" | "owns">,
  id: string,
): Pack =>
  packs[id] ?? packOf((kept[id]?.arms ?? []).filter(isArm), placesIn(owns))

/** The chest, and all backpacks. */
export const storeOf = (town: Town, players: readonly string[]): Store => ({
  ...{ chest: town.chest, places: placesIn(town.owns) },
  packs: Object.fromEntries(players.map((id) => [id, packAtHome(town, id)])),
})

/** How many of something the inn has. What is in a backpack isn't the inn's. */
export const innHas = (
  { stock, chest }: Pick<Town, "stock" | "chest">,
  what: LootId,
): number => stock[what] + whatIn(chest).filter((each) => each === what).length

/** The town once one of these is taken out of wherever the inn has it, or null if there is none. */
export const takenOut = (town: Town, what: LootId): Town | null => {
  const { stock, chest } = town
  if (stock[what] > 0)
    return { ...town, stock: { ...stock, [what]: stock[what] - 1 } }
  const at = chest.findLastIndex((each) => each.what === what)
  return at < 0 ? null : { ...town, chest: chest.toSpliced(at, 1) }
}
