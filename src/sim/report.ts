import { ceremonyOf, dayPaid, paidOn } from "./ceremony"
import { isPastMidnight } from "./bedtime"
import { fullPriceOf } from "./checkingOut"
import { CONFIG, type Config } from "./config"
import type { ChoiceId, LineId, PageChoiceId } from "./dialogue"
import { endIdOf, extrasIn } from "./extras"
import { isBinLeftIn, lacksLeftIn, type Lack } from "./faults"
import { CHEF, cleanersIn, letGoIdOf, LYLE } from "./hiring"
import { truckOn } from "./garbage"
import type { PlayerInput } from "@/src/shared/sim/input"
import type { GameState, Payment, Player } from "./state"
import { answersWithInteract } from "./interaction"
import { sumOf } from "./money"
import { roomsToGiveIn } from "./openRooms"
import { repairIdOf } from "./repairs"
import { bedIdOf } from "./betterBeds"
import {
  buyableFor,
  innItemsIn,
  itemsIn,
  leavesFor,
  shopDayOf,
  type Ware,
  type WareId,
  wingIdOf,
} from "./shop"
import { isStayingOn } from "./stays"
import { toldTo } from "./talking"
import type { World } from "./world"

/** How a day went, for whoever goes to bed at the end of it. */
export type DayReport = Readonly<{
  /** The money that guests paid, and machines and tips earned, on it. */
  taken: number
  /** What anybody paid on it for something else. */
  tips: number
  /** Who checked out on it, in the order they did. */
  checkedOut: readonly Omit<Payment, "guest" | "paidAt">[]
  /** The guest rooms that aren't made up, by their names. */
  undone: readonly string[]
  /** What each of those lacks. */
  lacks: Readonly<Record<string, readonly Lack[]>>
  /** Those that only lack an empty bin to be fully clean. */
  binsLeft: readonly string[]
  /**
   * The rooms whose guests mean to check out on the day after it, in the order of the world,
   * and about how much each brings: the plain price of all their nights. What they will
   * really pay goes by how happy they are, which nobody knows before.
   */
  leaving: readonly Readonly<{ room: string; about: number }>[]
  /**
   * When the garbage truck comes on the day after it, in minutes since the game's first
   * midnight. It is missing if it doesn't.
   */
  truckAt?: number
}>

/** It is worked out from what the state keeps, and never kept itself. */
export const dayReportOf = (
  world: World,
  state: GameState,
  day: number,
  config: Config,
): DayReport => {
  const onDay = paidOn(state, day, config)
  const { earned } = state
  const truckAt = truckOn(day + 1, config)
  const rooms = roomsToGiveIn(world, state)
  const lacking = rooms
    .map((room) => [room, lacksLeftIn(world, state, room, day)] as const)
    .filter(([, lacks]) => lacks.length > 0)
  return {
    taken: sumOf(onDay) + (earned?.day === day ? earned.onDay : 0),
    tips: sumOf(
      (state.rewards ?? []).filter((tip) => dayPaid(tip, config) === day),
    ),
    checkedOut: onDay.map(({ room, amount, fullPrice, stars, reasons }) => ({
      ...{ room, amount, fullPrice, stars, reasons },
    })),
    undone: lacking.map(([room]) => room),
    lacks: Object.fromEntries(lacking),
    binsLeft: rooms.filter((room) => isBinLeftIn(world, state, room, day)),
    leaving: Object.keys(world.guestRooms).flatMap((room) =>
      state.guests
        .filter(
          (guest) =>
            guest.room === room &&
            isStayingOn(guest) &&
            guest.checksOut <= day + 1,
        )
        .map((guest) => ({ room, about: fullPriceOf(guest, config) })),
    ),
    ...(truckAt !== undefined && { truckAt }),
  }
}

/** What comes at the end of the day, one after another, for who is in bed. */
export type PageId = "report" | NonNullable<Player["page"]>

/** What closes each. */
const CLOSES: Readonly<Record<PageId, PageChoiceId>> = {
  report: "goOn",
  shop: "goodNight",
}
/** And the shop for who is up: see `openShop`. */
const CLOSES_BY_DAY = "closeShop"

const closeOf = (page: PageId, { inBed }: Pick<Player, "inBed">) =>
  page === "shop" && inBed === undefined ? CLOSES_BY_DAY : CLOSES[page]

/**
 * Somebody who is up as they open the shop. Only a game with a town has it so, and these
 * rules open it for nobody: see shopByDay.ts in src/game/sim.
 */
export const openShop = (
  { workIn: _, ...player }: Player,
  { closeSteps }: Config,
): Player => {
  void _
  return { ...player, page: "shop", reads: closeSteps }
}

/** Whether they walk off, rather than turn a page, which is done with left and right alone. */
const isWalkingOff = ({ moveX, moveY }: PlayerInput): boolean =>
  (moveX !== 0 || moveY !== 0) && moveX !== -moveY

/** Whether it can be picked on such a page at any time, and is no answer to a guest. */
export const isPageChoice = (
  { guestRooms, wings = {} }: Pick<World, "guestRooms" | "wings">,
  choice: string,
): choice is PageChoiceId => {
  // Also those that it can have some day
  const rooms = new Set([
    ...Object.keys(guestRooms),
    ...Object.values(wings).flatMap((wing) => wing.guestRooms),
  ])
  const all: readonly string[] = [
    ...Object.keys(wings).map(wingIdOf),
    ...[
      ...Object.values(CLOSES),
      CLOSES_BY_DAY,
      ...itemsIn(CONFIG),
      ...innItemsIn(CONFIG),
    ],
    ...extrasIn(CONFIG).flatMap((id) => [id, endIdOf(id)]),
    ...[LYLE, CHEF, ...cleanersIn(CONFIG)].flatMap((id) => [id, letGoIdOf(id)]),
    ...[...rooms].flatMap((room) => [bedIdOf(room), repairIdOf(room)]),
  ]
  return all.includes(choice)
}

/** The page that somebody has open, if any. */
export const pageOf = ({ reads, page }: Player): PageId | null =>
  reads === undefined ? null : (page ?? "report")

/** What a player can answer now, and what to: a guest's line, or a page. */
export type Asked = Readonly<{
  line: LineId | PageId
  choices: readonly ChoiceId[]
  /** All that is on each page of the shop's shelves, of which one is seen at a time. */
  leaves?: readonly (readonly ChoiceId[])[]
  /** Interact does something else where they are, and doesn't pick an answer. */
  interactActs?: boolean
}>

/** Whether it is a page, and no guest says it. */
export const isPage = (line: Asked["line"]): line is PageId =>
  Object.hasOwn(CLOSES, line)

/**
 * It is null for someone who isn't talking and has no page open. They can't
 * close one at first. And in a game that runs in another window, it is asked of
 * what this one has got. So no press from before it was there can close it.
 */
export const askedOf = (
  world: World,
  state: GameState,
  playerId: string,
  config: Config = CONFIG,
): Asked | null => {
  const player = state.players.find(({ id }) => id === playerId)
  const page = player && pageOf(player)
  if (!page) {
    const told = toldTo(world, state, playerId, config)
    if (!told || !player) return null
    const interactActs = !answersWithInteract(world, state, player, config)
    return { ...told, interactActs }
  }
  const canPick = player.reads === 0
  // What closes it is first, as that is marked: nothing is bought by mistake.
  if (page !== "shop")
    return { line: page, choices: canPick ? [closeOf(page, player)] : [] }
  const idsOf = (wares: readonly Ware[]) => wares.map(({ id }) => id)
  const wares = buyableFor(world, state, player, config)
  return {
    line: page,
    choices: canPick ? [closeOf(page, player), ...idsOf(wares)] : [],
    leaves: leavesFor(world, state, player, config).map((leaf) =>
      idsOf(leaf.wares),
    ),
  }
}

/** What they do on a page that others share in, for `settle` in tick.ts. */
export type PageDeed =
  | Readonly<{ kind: "payWages"; day: number }>
  | Readonly<{ kind: "buy"; ware: WareId; day: number }>

/**
 * A step of someone who has a page open: all they can do is close it, buy something in the
 * shop, and skip the reveal of the report. The staff is paid as the report is closed. None of it
 * can be done at once, as the press may be meant for something else.
 */
export const stepReader = (
  world: World,
  state: GameState,
  player: Player,
  input: PlayerInput,
  config: Config,
): Readonly<{ player: Player; did: readonly PageDeed[] }> => {
  const { choice, interactPressed } = input
  const { reads = 0, page, ...closed } = player
  const { closeSteps } = config
  const day = shopDayOf(state, player, config)
  const isByDay = player.inBed === undefined
  // They would never fall asleep with it open.
  if (isByDay && isPastMidnight(state, config))
    return { player: closed, did: [] }
  const stays = (reads: number) => ({ player: { ...player, reads }, did: [] })
  if (!page && interactPressed && reads > closeSteps) {
    const { steps } = ceremonyOf(paidOn(state, day, config), config)
    if (steps - reads >= closeSteps) return stays(closeSteps)
  }
  if (reads > 0) return stays(reads - 1)
  if (isByDay && isWalkingOff(input)) return { player: closed, did: [] }
  if (page === "shop") {
    const wares = buyableFor(world, state, player, config)
    const ware = wares.find(({ id }) => id === choice)?.id
    if (ware) return { player, did: [{ kind: "buy", ware, day }] }
  }
  if (choice !== closeOf(page ?? "report", player)) return { player, did: [] }
  if (page === "shop") return { player: closed, did: [] }
  return {
    player: { ...closed, page: "shop", reads: closeSteps },
    did: [{ kind: "payWages", day }],
  }
}
