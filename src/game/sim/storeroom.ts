import { isArm } from "@/src/outside/town/sim/arming"
import { allPutAway, type Store } from "@/src/outside/town/sim/chest"
import { isPaidFor, placesIn } from "@/src/outside/town/sim/gives"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { middleOf, type Rect } from "@/src/shared/sim/places"
import type { Config } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { armsIn } from "./people"
import type { Town } from "./state"

/*
 * What was brought home: in the chest, or at a place of its own, which only a few things have.
 * What doesn't fit into the chest stays in the backpack of whoever has it.
 */

/** What somebody has in their backpack by day: at least what they fight with. */
export const packAtHome = (
  { packs, people, owns }: Pick<Town, "packs" | "people" | "owns">,
  id: string,
): Pack => packs[id] ?? packOf(people[id].arms.filter(isArm), placesIn(owns))

/** Whether somebody has anything with them that isn't there to fight with. */
export const hasToUnpack = (town: Town, id: string): boolean =>
  packAtHome(town, id).some(({ what }) => !isArm(what))

/** The chest, and all backpacks. */
export const storeOf = (town: Town, players: readonly string[]): Store => ({
  ...{ chest: town.chest, stock: town.stock, places: placesIn(town.owns) },
  ...(town.shelves && { shelves: town.shelves }),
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

const inPack = (town: Town, id: string, what: LootId): number =>
  packAtHome(town, id).findIndex((each) => each.what === what)

/** Whether a player could hand over one of these: out of their own backpack, or the inn's. */
export const hasAtHand = (town: Town, id: string, what: LootId): boolean =>
  inPack(town, id, what) >= 0 || innHas(town, what) > 0

/** The town once they have: their own goes first, as that is what they came with. */
export const handedOver = (
  town: Town,
  id: string,
  what: LootId,
): Town | null => {
  const at = inPack(town, id, what)
  if (at < 0) return takenOut(town, what)
  const pack = packAtHome(town, id).toSpliced(at, 1)
  return { ...town, packs: { ...town.packs, [id]: pack } }
}

/** Whether there is anything that this player could sell. */
export const hasAnyToSell = (town: Town, id: string): boolean =>
  [...town.chest, ...packAtHome(town, id)].some(({ what }) => isPaidFor(what))

/** The chest itself, or null in an inn without one. */
export const chestIn = ({ rooms }: Pick<World, "rooms">): Rect | null => {
  for (const { furniture } of Object.values(rooms)) {
    const chest = furniture.find(({ kind }) => kind === "chest")
    if (chest) return chest
  }
  return null
}

/** Whether somebody there can reach it. */
export const isAtChest = (
  world: World,
  from: Place,
  config: Config,
): boolean => {
  const chest = chestIn(world)
  return (
    chest !== null &&
    roomAt(world, from) === roomAt(world, middleOf(chest)) &&
    isInReach(from, chest, config)
  )
}

/** The town with these in the chest and the backpacks. Whoever has a weapon with them keeps it. */
export const withStore = (
  town: Town,
  { chest, stock, packs }: Store,
): Town => ({
  ...{ ...town, chest, stock, packs: { ...town.packs, ...packs } },
  people: {
    ...town.people,
    ...Object.fromEntries(
      Object.entries(packs).map(([id, pack]) => [
        id,
        { ...town.people[id], arms: armsIn(pack) },
      ]),
    ),
  },
})

/** With all but weapons put away that this player has with them, as far as there is room. */
export const putAllAway = (town: Town, id: string): Town => {
  const store = storeOf(town, [id])
  const next = allPutAway(store, id)
  return next === store ? town : withStore(town, next)
}

/** With all of these that a player has with them at the places of their own. */
export const putDown = (
  town: Town,
  id: string,
  these: readonly LootId[],
): Town => {
  const all = packAtHome(town, id)
  const left = all.filter(({ what }) => !these.includes(what))
  if (left.length === all.length) return town
  const stock = { ...town.stock }
  for (const { what } of all) if (these.includes(what)) stock[what] += 1
  return { ...town, stock, packs: { ...town.packs, [id]: left } }
}
