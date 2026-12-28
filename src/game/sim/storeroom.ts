import { isArm } from "@/src/outside/town/sim/arming"
import { chestDoes, type Store } from "@/src/outside/town/sim/chest"
import { placesIn } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { inputOf, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { middleOf, type Rect } from "@/src/shared/sim/places"
import type { Config } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { armsIn } from "./people"
import type { Look, Town, WholeState } from "./state"

/*
 * What was brought home: in the chest, or at a place of its own, which only a few things have.
 * What doesn't fit into the chest stays in the backpack of whoever has it.
 */

/** What somebody has in their backpack by day: at least what they fight with. */
export const packAtHome = (
  { packs, people, owns }: Pick<Town, "packs" | "people" | "owns">,
  id: string,
): Pack => packs[id] ?? packOf(people[id].arms.filter(isArm), placesIn(owns))

/** The chest, and all backpacks. */
export const storeOf = (town: Town, players: readonly string[]): Store => ({
  ...{ chest: town.chest, stock: town.stock, places: placesIn(town.owns) },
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
const withStore = (town: Town, { chest, stock, packs }: Store): Town => ({
  ...{ ...town, chest, stock, packs },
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

/** With somebody at the open chest, from this step on. */
export const opened = (state: WholeState, id: string): WholeState => {
  const town = state.town!
  const looks = { ...town.looks, [id]: { since: state.step } }
  return { ...state, town: { ...town, looks } }
}

const isWalking = ({ moveX, moveY }: PlayerInput) => moveX !== 0 || moveY !== 0

/**
 * What those do who have the chest open, one after another, and what they do besides, which is
 * nothing. It closes for who walks off, as what one searches outside does.
 */
export const stepChest = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  config: Config,
): Readonly<{ state: WholeState; inputs: Inputs }> => {
  const { looks: before } = state.town ?? {}
  if (!before) return { state, inputs }
  let town = state.town!
  const looks: Record<string, Look> = {}
  const others: Record<string, PlayerInput> = { ...inputs }
  const ids = state.players.map(({ id }) => id)
  for (const { id, place, inBed } of state.players) {
    const look = before[id]
    if (!look) continue
    const input = inputOf(inputs, id)
    const walks = isWalking(input)
    const isSettling = !look.stands && state.step - look.since <= NIGHT.settles
    others[id] = {
      ...{ ...input, moveX: 0, moveY: 0, choice: null },
      ...{ interactPressed: false, interactHeld: false },
    }
    if (input.choice === "leave") continue
    const goes =
      input.away !== undefined ||
      inBed !== undefined ||
      !isAtChest(world, place, config) ||
      (walks && !isSettling)
    if (goes) {
      others[id] = input
      continue
    }
    looks[id] = walks || look.stands ? look : { ...look, stands: true }
    if (input.choice === null) continue
    const store = storeOf(town, ids)
    const next = chestDoes(store, id, input.choice)
    if (next !== store) town = withStore(town, next)
  }
  const { looks: _, ...rest } = town
  void _
  const isAny = Object.keys(looks).length > 0
  return {
    state: { ...state, town: { ...rest, ...(isAny && { looks }) } },
    inputs: others,
  }
}
