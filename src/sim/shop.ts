import { nextBed } from "./betterBeds"
import type { BedId, Config, ExtraId, InnItemId, ItemId } from "./config"
import {
  changeExtra,
  endIdOf,
  extrasIn,
  hasExtraOn,
  type EndId,
} from "./extras"
import {
  changeChef,
  changeCleaner,
  changeHire,
  CHEF,
  cleanersForHire,
  hireCostOn,
  isChefOn,
  isCleanerOn,
  isHiredOn,
  letGoIdOf,
  LYLE,
  type Hand,
  type HireId,
} from "./hiring"
import { hasOnMenu, MENU } from "./menu"
import { spend, stockOf, type Stock } from "./junk"
import { eveningBill, moneyOf, mortgageOf } from "./money"
import {
  nextRepair,
  saleOf,
  type Repair,
  type RepairId,
  type Sale,
} from "./repairs"
import type { GameState, Kitchen, MenuId, Player } from "./state"
import type { World } from "./world"

/*
 * The shop, which players can buy from before they go to sleep, all with the money of the
 * inn. Some of it is for whoever buys it, once and for good. The rest is for the inn, and
 * is bought once for all players: things that it has for good, repairs, and wings. What Sally
 * is paid more for costs nothing there, but goes on each evening's bill from the next one
 * on, until it is taken back in the same place: see extras.ts. So it is with the handyman,
 * who is hired and let go there: see hiring.ts. The shop also buys what the junk in the
 * cellar gave, but for what repairs still need.
 * What the kitchen can make is there too, once the inn has one, each thing after another:
 * see menu.ts. All of it is on shelves, with some pages each. Which one somebody looks at is up to
 * their own window: see controls.ts in src/session.
 */

/** What a wing is picked by, which names it, so that nobody gets another. */
export type WingId = `wing:${string}`
export const wingIdOf = (wing: string): WingId => `wing:${wing}`

/** What something for the kitchen's menu is picked by. */
export type MenuWareId = `menu:${MenuId}`
export const menuWareOf = (id: MenuId): MenuWareId => `menu:${id}`

/** What all wood and metal is sold by that can be. */
export const SELL_JUNK = "sellJunk" as const

/** Whatever is bought there, by the id that it is picked by. */
export type WareId =
  | ItemId
  | InnItemId
  | BedId
  | RepairId
  | WingId
  | MenuWareId
  | ExtraId
  | EndId
  | HireId
  | typeof SELL_JUNK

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
      id: InnItemId | BedId
      price: number
      /** Whether the inn has it already. */
      isOwned: boolean
    }>
  | (Readonly<{ kind: "repair" }> & Repair)
  | (Readonly<{ kind: "sell"; id: typeof SELL_JUNK }> & Sale)
  | Readonly<{ kind: "wing"; id: WingId; wing: string; price: number }>
  | Readonly<{
      kind: "menu"
      id: MenuWareId
      item: MenuId
      price: number
      /** Whether the kitchen has it already, */
      isOwned: boolean
      /** and whether it has what comes before it. */
      isOpen: boolean
    }>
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
      hand: Hand
      /** They are hired by the one, and let go by the other. */
      id: HireId
      isAgreed: boolean
      perDay: number
    }>

/** Each kind of thing has a shelf of its own. */
export type ShelfId = Exclude<Ware["kind"], "hire" | "wing" | "sell">
const SHELVES: readonly ShelfId[] = ["own", "inn", "menu", "extra", "repair"]

/** One page of a shelf, as somebody sees it at once. */
export type Leaf = Readonly<{ shelf: ShelfId; wares: readonly Ware[] }>

type Shop = Pick<
  GameState,
  | "payments"
  | "takenBefore"
  | "earned"
  | "tips"
  | "rewards"
  | "spent"
  | "eggMoney"
  | "players"
  | "closedRooms"
  | "reopensOn"
  | "wings"
  | "innOwns"
  | "kitchen"
  | "bar"
  | "extras"
  | "laundry"
  | "handyman"
  | "cleaners"
  | "chef"
  | "maid"
  | "junk"
  | "junkSpent"
>

/** What the bill of an evening goes by, and what there is to sell for it. */
type Bills = Parameters<typeof eveningBill>[0] & Parameters<typeof saleOf>[1]

/** What there is on its shelves goes by this. */
type Sold = Pick<
  Shop,
  | "closedRooms"
  | "reopensOn"
  | "wings"
  | "innOwns"
  | "kitchen"
  | "extras"
  | "handyman"
  | "cleaners"
  | "chef"
  | "kitchen"
  | "junk"
  | "junkSpent"
>

/**
 * The next wing or floor that the inn can buy, by its name, if there is any more. A floor is
 * built onto what is under it, so that has to be open by then.
 */
export const nextWing = (
  world: World,
  { wings = {} }: Pick<GameState, "wings">,
): string | null =>
  Object.entries(world.wings ?? {}).find(
    ([name, { site }]) => site && !Object.hasOwn(wings, name),
  )?.[0] ?? null

/** Everything for one player that it ever has. */
export const itemsIn = ({ shop }: Config): readonly ItemId[] =>
  Object.keys(shop) as ItemId[]

/** And everything for the inn, but for beds and repairs. */
export const innItemsIn = ({ innShop }: Config): readonly InnItemId[] =>
  Object.keys(innShop) as InnItemId[]

export const hasItem = ({ owns }: Pick<Player, "owns">, item: ItemId) =>
  owns?.includes(item) ?? false

/** These of a shelf in the order they are shown: the cheapest first. */
const byPrice = <T extends Readonly<{ price: number }>>(
  wares: readonly T[],
): T[] => wares.toSorted((one, other) => one.price - other.price)

/** All that is on the tree of the kitchen's menu, also what is bought, or comes later. */
const menuWaresFor = (kitchen: Kitchen, { menu }: Config): readonly Ware[] =>
  MENU.map((item) => ({
    ...{ kind: "menu", id: menuWareOf(item), item, price: menu[item].price },
    isOwned: hasOnMenu(kitchen, item),
    isOpen: hasOnMenu(kitchen, menu[item].after),
  }))
/** The chef, as he is on offer on the evening of a day. */
const chefFor = (
  state: Pick<Sold, "chef">,
  day: number,
  { chef: { perDay } }: Config,
): Extract<Ware, { kind: "hire" }> => {
  const isAgreed = isChefOn(state, day + 1)
  const id = isAgreed ? letGoIdOf(CHEF) : CHEF
  return { kind: "hire", hand: CHEF, id, isAgreed, perDay }
}

/** Everything that it has now for a player, in the order it is shown. */
export const waresFor = (
  world: World,
  state: Sold,
  player: Player,
  config: Config,
): readonly Ware[] => {
  const repair = nextRepair(world, state, config)
  const bed = nextBed(world, state)
  const day = player.inBed ?? 0
  const wing = day >= config.wing.firstEvening ? nextWing(world, state) : null
  const isHired = isHiredOn(state, day + 1)
  const sale = saleOf(world, state, config)
  return [
    ...byPrice(
      itemsIn(config).map((id) => ({
        ...{ kind: "own" as const, id, price: config.shop[id].price },
        isOwned: hasItem(player, id),
      })),
    ),
    ...(sale.pays > 0
      ? [{ kind: "sell" as const, id: SELL_JUNK, ...sale }]
      : []),
    ...byPrice([
      ...innItemsIn(config)
        .filter(
          (id) => (id !== "kitchen" && id !== "bar") || world[id] !== undefined,
        )
        .map((id) => ({
          ...{ kind: "inn" as const, id, price: config.innShop[id].price },
          isOwned: state.innOwns.includes(id),
        })),
      ...(bed
        ? [
            {
              ...{ kind: "inn" as const, id: bed, isOwned: false },
              price: config.betterBed.price,
            },
          ]
        : []),
    ]),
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
            ...{ hand: LYLE, id: isHired ? letGoIdOf(LYLE) : LYLE },
            isAgreed: isHired,
            perDay: hireCostOn(state, day + 1, config),
          },
        ]
      : []),
    ...cleanersForHire(world, state, day, config).map((hand) => {
      const isAgreed = isCleanerOn(state, hand, day + 1)
      return {
        ...{ kind: "hire" as const, hand, isAgreed },
        id: isAgreed ? letGoIdOf(hand) : hand,
        perDay: config.cleaners[hand].perDay,
      }
    }),
    ...(state.kitchen ? [chefFor(state, day, config)] : []),
    ...(state.kitchen ? menuWaresFor(state.kitchen, config) : []),
    ...(repair ? [{ kind: "repair" as const, ...repair }] : []),
    ...(wing !== null
      ? [
          {
            ...{ kind: "wing" as const, id: wingIdOf(wing), wing },
            price: config.wing.price,
          },
        ]
      : []),
  ]
}

/** Whether there is nothing more to pay for it. */
export const isBought = (ware: Ware): boolean =>
  (ware.kind === "own" || ware.kind === "inn" || ware.kind === "menu") &&
  ware.isOwned

/**
 * The shelf that something is on: whoever is for hire is on that of the staff, as Sally is,
 * what is built is with the repairs, and what the inn sells with what it buys.
 */
const shelfOf = ({ kind }: Ware): ShelfId => {
  if (kind === "hire") return "extra"
  if (kind === "wing") return "repair"
  return kind === "sell" ? "inn" : kind
}

/**
 * The pages of all shelves that have anything on them, one after another. What is bought
 * is at the end of its shelf.
 */
export const leavesFor = (
  world: World,
  state: Sold,
  player: Player,
  config: Config,
): readonly Leaf[] => {
  const { perPage } = config.shelf
  const all = waresFor(world, state, player, config)
  return SHELVES.flatMap((shelf): readonly Leaf[] => {
    const its = all.filter((ware) => shelfOf(ware) === shelf)
    // It is drawn as a tree, whose branches stay where they are.
    if (shelf === "menu") return its.length > 0 ? [{ shelf, wares: its }] : []
    const wares = [
      ...its.filter((ware) => !isBought(ware)),
      ...its.filter(isBought),
    ]
    return Array.from(
      { length: Math.ceil(wares.length / perPage) },
      (_, i) => ({
        shelf,
        wares: wares.slice(i * perPage, (i + 1) * perPage),
      }),
    )
  })
}

/**
 * What it costs as it is picked. What the staff is paid is only on the evening's bill, and
 * what is sold costs nothing.
 */
export const priceOf = (ware: Ware): number =>
  "price" in ware ? ware.price : 0

/** What there is too little of for something. */
export type Missing = Stock & Readonly<{ money: number }>

/** How much more money it takes than there is, and wood and metal: none once it is bought. */
export const missingFor = (
  world: World,
  state: Shop,
  ware: Ware,
  config: Config,
): Missing => {
  const { wood, metal } = stockOf(world, state, config)
  const needs = ware.kind === "repair" ? ware.needs : { wood: 0, metal: 0 }
  return {
    money: isBought(ware) ? 0 : Math.max(0, priceOf(ware) - moneyOf(state)),
    wood: Math.max(0, needs.wood - wood),
    metal: Math.max(0, needs.metal - metal),
  }
}

/** Whether it isn't bought yet, and there is all that it takes. */
const canPay = (...of: Parameters<typeof missingFor>): boolean =>
  !isBought(of[2]) &&
  !(of[2].kind === "menu" && !of[2].isOpen) &&
  Object.values(missingFor(...of)).every((n) => n === 0)

/**
 * Whether its shelf says that there is something for them: there is the money for it now.
 * There always is for what is paid by the day, so that is only new on its first evening.
 * What they can sell is nothing to pay for.
 */
export const isWorthALook = (
  world: World,
  state: Shop,
  player: Player,
  ware: Ware,
  config: Config,
): boolean =>
  ware.kind === "extra" || ware.kind === "hire"
    ? !ware.isAgreed && player.inBed === config.maid.firstDay
    : ware.kind !== "sell" && canPay(world, state, ware, config)

/** What of that they can buy now. */
export const buyableFor = (
  world: World,
  state: Shop,
  player: Player,
  config: Config,
): readonly Ware[] =>
  waresFor(world, state, player, config).filter((ware) =>
    canPay(world, state, ware, config),
  )

/**
 * The players once something is bought. What another in the shop is about to press may be
 * gone, something else, or too dear by now, so nobody there can press for a moment. So it is
 * with the bill once something is sold for it.
 */
const heldBack = (
  players: readonly Player[],
  { closeSteps }: Config,
  page: Player["page"] = "shop",
): readonly Player[] =>
  players.map((each) =>
    each.page === page ? { ...each, reads: closeSteps } : each,
  )

/** The laundry once there are more spare sheets and towels, which come to their shelves. */
const withMoreSpares = (
  { laundry }: Pick<GameState, "laundry">,
  { linen, innShop }: Config,
): GameState["laundry"] => {
  const more = innShop.spareLinen.spares - linen.spares
  return {
    ...laundry,
    ...{ sheets: laundry.sheets + more, towels: laundry.towels + more },
  }
}

/** One of the staff once they are hired on the evening of a day, or let go. */
const hiredIn = (
  state: Shop,
  hand: Hand,
  day: number,
): Partial<Pick<Shop, "handyman" | "cleaners" | "chef">> => {
  if (hand === LYLE) return { handyman: changeHire(state, day) }
  if (hand === CHEF) return { chef: changeChef(state, day) }
  return { cleaners: changeCleaner(state, hand, day) }
}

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
        players: heldBack(
          state.players.map((each) =>
            each.id === playerId
              ? { ...each, owns: [...(each.owns ?? []), ware.id] }
              : each,
          ),
          config,
        ),
      }
    case "inn":
      return {
        ...state,
        ...(ware.id === "spareLinen" && {
          laundry: withMoreSpares(state, config),
        }),
        innOwns: [...state.innOwns, ware.id],
        // Boarded up until then, as a room is that is repaired
        ...((ware.id === "kitchen" || ware.id === "bar") && {
          [ware.id]: { opensOn: day + 1 },
        }),
        players: heldBack(state.players, config),
      }
    case "menu":
      return {
        ...state,
        kitchen: {
          ...state.kitchen!,
          menu: { ...state.kitchen!.menu, [ware.item]: day + 1 },
        },
        players: heldBack(state.players, config),
      }
    case "repair":
      return {
        ...state,
        reopensOn: { ...state.reopensOn, [ware.room]: day + 1 },
        ...spend(state, ware.needs),
        players: heldBack(state.players, config),
      }
    case "sell":
      return {
        ...state,
        ...spend(state, ware.sells, ware.pays),
        players: heldBack(state.players, config),
      }
    case "wing":
      return {
        ...state,
        wings: {
          ...state.wings,
          [ware.wing]: { opensOn: day + 1 + config.wing.buildDays },
        },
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
        ...hiredIn(state, ware.hand, day),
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

/**
 * What wood and metal can be sold for on the page of the bill, if there isn't enough money
 * for all of it, or null.
 */
export const saleForBill = (
  world: World,
  state: Bills,
  day: number,
  config: Config,
): Sale | null => {
  const sale = saleOf(world, state, config)
  const isShort = eveningBill(state, day, config).left > 0
  return isShort && sale.pays > 0 ? sale : null
}

/**
 * The same once that is sold, unless another has just done so. It goes to the bank at once,
 * so that the bill is that much less, whatever the bank would leave the inn. Only what is
 * over then is money.
 */
export const sellForBill = <T extends Shop & Bills>(
  world: World,
  state: T,
  day: number,
  config: Config,
): T => {
  const sale = saleForBill(world, state, day, config)
  if (!sale) return state
  const { spent } = state
  const { due } = mortgageOf(state, day, config)
  const mortgage = spent.mortgage + Math.min(sale.pays, due)
  return {
    ...{ ...state, ...spend(state, sale.sells, sale.pays) },
    spent: { ...spent, mortgage },
    players: heldBack(state.players, config, "mortgage"),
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
