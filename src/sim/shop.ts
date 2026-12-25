import type { Config, ItemId } from "./config"
import { moneyOf } from "./money"
import { nextRepair, type Repair, type RepairId } from "./repairs"
import type { GameState, Player } from "./state"
import type { World } from "./world"

/*
 * The shop, which players can buy from before they go to sleep, all with the money of the
 * inn. Some of it is for whoever buys it, once and for good. The rest is for the inn, and
 * is bought once for all players.
 */

/** Whatever is bought there, by the id that it is picked by. */
export type WareId = ItemId | RepairId

/** Something that the shop has, and whom it is for. */
export type Ware =
  | Readonly<{
      kind: "own"
      id: ItemId
      price: number
      /** Whether this player has it already. */
      isOwned: boolean
    }>
  | (Readonly<{ kind: "repair" }> & Repair)

type Shop = Pick<
  GameState,
  "payments" | "spent" | "players" | "closedRooms" | "reopensOn"
>

/** Everything for one player that it ever has. */
export const itemsIn = ({ shop }: Config): readonly ItemId[] =>
  Object.keys(shop) as ItemId[]

export const hasItem = ({ owns }: Pick<Player, "owns">, item: ItemId) =>
  owns?.includes(item) ?? false

/** Everything that it has now for a player, in the order it is shown. */
export const waresFor = (
  world: World,
  state: Pick<Shop, "closedRooms" | "reopensOn">,
  player: Player,
  config: Config,
): readonly Ware[] => {
  const repair = nextRepair(world, state, config)
  return [
    ...itemsIn(config).map((id) => ({
      ...{ kind: "own" as const, id, price: config.shop[id].price },
      isOwned: hasItem(player, id),
    })),
    ...(repair ? [{ kind: "repair" as const, ...repair }] : []),
  ]
}

/** What of that they can buy now. */
export const buyableFor = (
  world: World,
  state: Shop,
  player: Player,
  config: Config,
): readonly Ware[] =>
  waresFor(world, state, player, config).filter(
    (ware) =>
      !(ware.kind === "own" && ware.isOwned) && ware.price <= moneyOf(state),
  )

/** The same with what a player has bought on the evening of a day, but not yet paid for. */
const withWare = <T extends Shop>(
  state: T,
  playerId: string,
  ware: Ware,
  day: number,
  { closeSteps }: Config,
): T => {
  switch (ware.kind) {
    case "own":
      return {
        ...state,
        players: state.players.map((each) =>
          each.id === playerId
            ? { ...each, owns: [...(each.owns ?? []), ware.id] }
            : each,
        ),
      }
    case "repair":
      return {
        ...state,
        reopensOn: { ...state.reopensOn, [ware.room]: day + 1 },
        // The next repair is in its place at once, so nobody can press for a moment.
        players: state.players.map((each) =>
          each.page === "shop" ? { ...each, reads: closeSteps } : each,
        ),
      }
  }
}

/** The same with something bought, unless another has just bought it, or spent the money. */
export const buy = <T extends Shop>(
  world: World,
  state: T,
  playerId: string,
  /** What it is, and the day whose evening it is to them, also past its end. */
  { ware: id, day }: Readonly<{ ware: WareId; day: number }>,
  config: Config,
): T => {
  const player = state.players.find((each) => each.id === playerId)
  const ware =
    player &&
    buyableFor(world, state, player, config).find((each) => each.id === id)
  if (!ware) return state
  const { spent } = state
  return {
    ...withWare(state, playerId, ware, day, config),
    spent: { ...spent, shop: spent.shop + ware.price },
  }
}

/** How fast somebody walks or runs who would go at this speed in their usual shoes. */
export const speedInShoes = (
  player: Pick<Player, "owns">,
  speed: number,
  { shop }: Config,
): number =>
  hasItem(player, "runningShoes")
    ? Math.round((speed * (100 + shop.runningShoes.percentFaster)) / 100)
    : speed
