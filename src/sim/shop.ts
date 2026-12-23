import type { Config, ItemId } from "./config"
import { moneyOf } from "./money"
import type { GameState, Player } from "./state"

/*
 * The shop, which players can buy from before they go to sleep. What they buy is their
 * own, once and for good, and paid with the money of the inn.
 */

/** Everything in it, in the order it is shown. */
export const itemsIn = ({ shop }: Config): readonly ItemId[] =>
  Object.keys(shop) as ItemId[]

export const hasItem = ({ owns }: Pick<Player, "owns">, item: ItemId) =>
  owns?.includes(item) ?? false

/** What a player can buy now. */
export const buyableFor = (
  state: Pick<GameState, "payments" | "spent">,
  player: Player,
  config: Config,
): readonly ItemId[] =>
  itemsIn(config).filter(
    (item) =>
      !hasItem(player, item) && config.shop[item].price <= moneyOf(state),
  )

/** The same with something bought, unless another has just spent the money for it. */
export const buy = <
  T extends Pick<GameState, "payments" | "spent" | "players">,
>(
  state: T,
  playerId: string,
  item: ItemId,
  config: Config,
): T => {
  const player = state.players.find(({ id }) => id === playerId)
  if (!player || !buyableFor(state, player, config).includes(item)) return state
  const { spent } = state
  return {
    ...state,
    spent: { ...spent, shop: spent.shop + config.shop[item].price },
    players: state.players.map((each) =>
      each === player ? { ...each, owns: [...(each.owns ?? []), item] } : each,
    ),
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
