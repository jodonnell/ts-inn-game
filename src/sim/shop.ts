import type { Config, ExtraId, InnItemId, ItemId } from "./config"
import {
  changeExtra,
  endIdOf,
  extrasIn,
  hasExtraOn,
  type EndId,
} from "./extras"
import { changeHire, isHiredOn, LETS_GO, LYLE, type HireId } from "./hiring"
import { moneyOf } from "./money"
import { nextRepair, type Repair, type RepairId } from "./repairs"
import type { GameState, Player } from "./state"
import type { World } from "./world"

/*
 * The shop, which players can buy from before they go to sleep, all with the money of the
 * inn. Some of it is for whoever buys it, once and for good. The rest is for the inn, and
 * is bought once for all players: things that it has for good, and repairs. What Sally
 * is paid more for costs nothing there, but goes on each evening's bill from the next one
 * on, until it is taken back in the same place: see extras.ts. So it is with the handyman,
 * who is hired and let go there: see hiring.ts.
 */

/** Whatever is bought there, by the id that it is picked by. */
export type WareId = ItemId | InnItemId | RepairId | ExtraId | EndId | HireId

/** Something that the shop has, and whom it is for. */
export type Ware =
  | Readonly<{
      kind: "own"
      id: ItemId
      price: number
      /** Whether this player has it already. */
      isOwned: boolean
    }>
  | Readonly<{
      kind: "inn"
      id: InnItemId
      price: number
      /** Whether the inn has it already. */
      isOwned: boolean
    }>
  | (Readonly<{ kind: "repair" }> & Repair)
  | Readonly<{
      kind: "extra"
      /** It is agreed on by the one, and taken back by the other. */
      id: ExtraId | EndId
      extra: ExtraId
      isAgreed: boolean
      /** How much more Sally is paid for each day with it. */
      perDay: number
    }>
  | Readonly<{
      kind: "hire"
      /** He is hired by the one, and let go by the other. */
      id: HireId
      isAgreed: boolean
      perDay: number
    }>

type Shop = Pick<
  GameState,
  | "payments"
  | "spent"
  | "players"
  | "closedRooms"
  | "reopensOn"
  | "innOwns"
  | "extras"
  | "handyman"
  | "maid"
>

/** Everything for one player that it ever has. */
export const itemsIn = ({ shop }: Config): readonly ItemId[] =>
  Object.keys(shop) as ItemId[]

/** And everything for the inn, but for repairs. */
export const innItemsIn = ({ innShop }: Config): readonly InnItemId[] =>
  Object.keys(innShop) as InnItemId[]

export const hasItem = ({ owns }: Pick<Player, "owns">, item: ItemId) =>
  owns?.includes(item) ?? false

/** Everything that it has now for a player, in the order it is shown. */
export const waresFor = (
  world: World,
  state: Pick<
    Shop,
    "closedRooms" | "reopensOn" | "innOwns" | "extras" | "handyman"
  >,
  player: Player,
  config: Config,
): readonly Ware[] => {
  const repair = nextRepair(world, state, config)
  const day = player.inBed ?? 0
  const isHired = isHiredOn(state, day + 1)
  return [
    ...itemsIn(config).map((id) => ({
      ...{ kind: "own" as const, id, price: config.shop[id].price },
      isOwned: hasItem(player, id),
    })),
    ...innItemsIn(config).map((id) => ({
      ...{ kind: "inn" as const, id, price: config.innShop[id].price },
      isOwned: state.innOwns.includes(id),
    })),
    // Nobody has met her before that.
    ...(day >= config.maid.firstDay ? extrasIn(config) : []).map((extra) => {
      const isAgreed = hasExtraOn(state, extra, day + 1)
      return {
        ...{ kind: "extra" as const, extra, isAgreed },
        id: isAgreed ? endIdOf(extra) : extra,
        perDay: config.maid.extras[extra].perDay,
      }
    }),
    ...(day >= config.maid.firstDay
      ? [
          {
            kind: "hire" as const,
            id: isHired ? LETS_GO : LYLE,
            isAgreed: isHired,
            perDay: config.handyman.perDay,
          },
        ]
      : []),
    ...(repair ? [{ kind: "repair" as const, ...repair }] : []),
  ]
}

/** Whether there is nothing more to pay for it. */
export const isBought = (ware: Ware): boolean =>
  (ware.kind === "own" || ware.kind === "inn") && ware.isOwned

/** What it costs as it is picked. What the staff is paid is only on the evening's bill. */
export const priceOf = (ware: Ware): number =>
  ware.kind === "extra" || ware.kind === "hire" ? 0 : ware.price

/** What of that they can buy now. */
export const buyableFor = (
  world: World,
  state: Shop,
  player: Player,
  config: Config,
): readonly Ware[] =>
  waresFor(world, state, player, config).filter(
    (ware) => !isBought(ware) && priceOf(ware) <= moneyOf(state),
  )

/**
 * The players once something is bought for all of them. What another in the shop is about
 * to press may be gone or something else by now, so nobody there can press for a moment.
 */
const heldBack = (
  players: readonly Player[],
  { closeSteps }: Config,
): readonly Player[] =>
  players.map((each) =>
    each.page === "shop" ? { ...each, reads: closeSteps } : each,
  )

/** The same with what a player has bought on the evening of a day, but not yet paid for. */
const withWare = <T extends Shop>(
  state: T,
  playerId: string,
  ware: Ware,
  day: number,
  config: Config,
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
    case "inn":
      return {
        ...state,
        innOwns: [...state.innOwns, ware.id],
        players: heldBack(state.players, config),
      }
    case "repair":
      return {
        ...state,
        reopensOn: { ...state.reopensOn, [ware.room]: day + 1 },
        players: heldBack(state.players, config),
      }
    case "extra":
      return {
        ...state,
        extras: changeExtra(state, ware.extra, day),
        players: heldBack(state.players, config),
      }
    case "hire":
      return {
        ...state,
        handyman: changeHire(state, day),
        players: heldBack(state.players, config),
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
    spent: { ...spent, shop: spent.shop + priceOf(ware) },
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
