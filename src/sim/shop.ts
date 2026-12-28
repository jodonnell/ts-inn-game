import { isProject } from "./projects"
import { todayOf } from "./clock"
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
  isChefOn,
  isCleanerOn,
  isHiredOn,
  letGoIdOf,
  LYLE,
  type Hand,
  type HireId,
} from "./hiring"
import { isLivingIn } from "./livingIn"
import { hasOnMenu, MENU } from "./menu"
import { moneyOf } from "./money"
import { nextRepair, type Repair, type RepairId } from "./repairs"
import type { GameState, Kitchen, MenuId, Player } from "./state"
import type { World } from "./world"

/*
 * The shop, which players can buy from before they go to sleep, all with the money of the
 * inn. Some of it is for whoever buys it, once and for good. The rest is for the inn, and
 * is bought once for all players: things that it has for good, repairs, and wings. What Sally
 * is paid more for costs nothing there, but is paid each evening from the next one
 * on, until it is taken back in the same place: see extras.ts. So it is with the handyman,
 * who is hired and let go there: see hiring.ts. Who lives at the inn isn't there: see livingIn.ts.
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
export type ShelfId = Exclude<Ware["kind"], "hire" | "wing">
const SHELVES: readonly ShelfId[] = ["own", "inn", "menu", "extra", "repair"]

/** One page of a shelf, as somebody sees it at once. */
export type Leaf = Readonly<{ shelf: ShelfId; wares: readonly Ware[] }>

type Shop = Pick<
  GameState,
  | "payments"
  | "takenBefore"
  | "earned"
  | "rewards"
  | "spent"
  | "players"
  | "closedRooms"
  | "reopensOn"
  | "projects"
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
>

/** What there is on its shelves goes by this. */
type Sold = Pick<
  GameState,
  | "step"
  | "closedRooms"
  | "reopensOn"
  | "projects"
  | "wings"
  | "innOwns"
  | "kitchen"
  | "extras"
  | "handyman"
  | "cleaners"
  | "chef"
  | "kitchen"
>

/**
 * The next wing or floor that the inn can buy, by its name, if there is any more. A floor is
 * built onto what is under it, so that has to be open by then.
 */
export const nextWing = (
  world: World,
  { wings = {}, projects }: Pick<GameState, "wings" | "projects">,
): string | null =>
  // An inn with a town around it is built on by hand alone.
  projects
    ? null
    : (Object.entries(world.wings ?? {}).find(
        ([name, { site }]) => site && !Object.hasOwn(wings, name),
      )?.[0] ?? null)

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

/**
 * The day on whose evening a player is in the shop: that on which they went to bed, or today
 * for who is there by day, as they can be in a game with a town.
 */
export const shopDayOf = (
  state: Pick<GameState, "step">,
  { inBed }: Pick<Player, "inBed">,
  config: Config,
): number => inBed ?? todayOf(state, config)

/** Everything that it has now for a player, in the order it is shown. */
export const waresFor = (
  world: World,
  state: Sold,
  player: Player,
  config: Config,
): readonly Ware[] => {
  const repair = nextRepair(world, state, config)
  const bed = nextBed(world, state)
  const day = shopDayOf(state, player, config)
  const wing = day >= config.wing.firstEvening ? nextWing(world, state) : null
  const isHired = isHiredOn(state, day + 1)
  const isForHire = (hand: Hand) => !isLivingIn(config, hand)
  return [
    ...byPrice(
      itemsIn(config).map((id) => ({
        ...{ kind: "own" as const, id, price: config.shop[id].price },
        isOwned: hasItem(player, id),
      })),
    ),
    ...byPrice([
      ...innItemsIn(config)
        .filter(
          (id) => (id !== "kitchen" && id !== "bar") || world[id] !== undefined,
        )
        .filter((id) => !isProject(state, id))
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
    ...(day >= config.maid.firstDay && !isLivingIn(config, "sally")
      ? extrasIn(config)
      : []
    ).map((extra) => {
      const isAgreed = hasExtraOn(state, extra, day + 1)
      return {
        ...{ kind: "extra" as const, extra, isAgreed },
        id: isAgreed ? endIdOf(extra) : extra,
        perDay: config.maid.extras[extra].perDay,
      }
    }),
    ...(day >= config.maid.firstDay && isForHire(LYLE)
      ? [
          {
            kind: "hire" as const,
            ...{ hand: LYLE, id: isHired ? letGoIdOf(LYLE) : LYLE },
            isAgreed: isHired,
            perDay: config.handyman.perDay,
          },
        ]
      : []),
    ...cleanersForHire(world, state, day, config)
      .filter(isForHire)
      .map((hand) => {
        const isAgreed = isCleanerOn(state, hand, day + 1)
        return {
          ...{ kind: "hire" as const, hand, isAgreed },
          id: isAgreed ? letGoIdOf(hand) : hand,
          perDay: config.cleaners[hand].perDay,
        }
      }),
    ...(state.kitchen && isForHire(CHEF) ? [chefFor(state, day, config)] : []),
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
 * and what is built is with the repairs.
 */
const shelfOf = ({ kind }: Ware): ShelfId => {
  if (kind === "hire") return "extra"
  return kind === "wing" ? "repair" : kind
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

/** What it costs as it is picked. What the staff is paid is only due each evening. */
const priceOf = (ware: Ware): number => ("price" in ware ? ware.price : 0)

/** How much more money it takes than there is: none once it is bought. */
export const missingFor = (
  state: Parameters<typeof moneyOf>[0],
  ware: Ware,
): number => (isBought(ware) ? 0 : Math.max(0, priceOf(ware) - moneyOf(state)))

/** Whether it isn't bought yet, and there is the money for it. */
const canPay = (...[state, ware]: Parameters<typeof missingFor>): boolean =>
  !isBought(ware) &&
  !(ware.kind === "menu" && !ware.isOpen) &&
  missingFor(state, ware) === 0

/**
 * Whether its shelf says that there is something for them: there is the money for it now.
 * There always is for what is paid by the day, so that is only new on its first evening.
 */
export const isWorthALook = (
  state: Shop & Sold,
  player: Player,
  ware: Ware,
  config: Config,
): boolean =>
  ware.kind === "extra" || ware.kind === "hire"
    ? !ware.isAgreed &&
      shopDayOf(state, player, config) === config.maid.firstDay
    : canPay(state, ware)

/** What of that they can buy now. */
export const buyableFor = (
  world: World,
  state: Shop & Sold,
  player: Player,
  config: Config,
): readonly Ware[] =>
  waresFor(world, state, player, config).filter((ware) => canPay(state, ware))

/**
 * The players once something is bought. What another in the shop is about to press may be
 * gone, something else, or too dear by now, so nobody there can press for a moment.
 */
const heldBack = (
  players: readonly Player[],
  { closeSteps }: Config,
): readonly Player[] =>
  players.map((each) =>
    each.page === "shop" ? { ...each, reads: closeSteps } : each,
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
    buyableFor(
      world,
      // It goes by that day alone.
      { ...state, step: 0 },
      { ...player, inBed: day },
      config,
    ).find((each) => each.id === id)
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
