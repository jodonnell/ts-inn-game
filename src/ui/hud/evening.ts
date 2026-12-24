import { ceremonyAt, type Revealed } from "@/src/sim/ceremony"
import { moneyOf, mortgageOf, wagesOf } from "@/src/sim/money"
import { buyableFor, hasItem, itemsIn } from "@/src/sim/shop"
import { dayReportOf, pageOf, type DayReport } from "@/src/sim/report"
import { isBedtime, isNight } from "@/src/sim/bedtime"
import { stepsIn } from "@/src/sim/clock"
import type { Config, ItemId } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import type { GameState, Player } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import type { CheckedOut, RoomName, Undone } from "../words"

/** What is left undone, with each room by what it is called. */
const namedIn = (
  { guestRooms }: World,
  { undone, binsLeft }: Pick<DayReport, "undone" | "binsLeft">,
  { roomPrices }: Config,
) => {
  const nameOf = (room: string): RoomName => ({
    room: guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  return {
    undone: undone.map((room) => ({
      ...nameOf(room),
      price: roomPrices[room],
    })),
    binsLeft: binsLeft.map(nameOf),
  }
}

/** The report on the day, with each room by what it is called. */
export type ReportHud = Pick<DayReport, "taken" | "takenInAll"> &
  Readonly<{
    checkedOut: readonly (CheckedOut &
      Pick<DayReport["checkedOut"][number], "reasons">)[]
    undone: readonly Undone[]
    binsLeft: readonly RoomName[]
    /** What of it is revealed so far. */
    revealed: Revealed
  }>

export const reportFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): ReportHud | null => {
  const { reads, inBed } = player
  if (reads === undefined || inBed === undefined) return null
  if (pageOf(player) !== "report") return null
  const report = dayReportOf(world, state, inBed, config)
  return {
    ...{ ...report, ...namedIn(world, report, config) },
    revealed: ceremonyAt(report.checkedOut, reads, config),
    checkedOut: report.checkedOut.map((each) => ({
      ...{ ...each, room: world.guestRooms[each.room].keySlot.label },
    })),
  }
}

/** What the inn costs on an evening, and what there is to pay it with. */
export type MortgageHud = Readonly<{
  /** For that day, for the inn and for Sally, and what is left from those before it. */
  mortgage: number
  wages: number
  before: number
  /** All of that, how much of it is paid now, and what is left then. */
  due: number
  pays: number
  left: number
  money: number
  canClose: boolean
}>

export const mortgageFor = (
  state: GameState,
  player: Player,
  config: Config,
): MortgageHud | null => {
  if (pageOf(player) !== "mortgage") return null
  const day = player.inBed ?? 0
  const mortgage = mortgageOf(state, day, config)
  const wages = wagesOf(state, day, config)
  return {
    ...{ mortgage: mortgage.today, wages: wages.today },
    before: mortgage.before + wages.before,
    due: mortgage.due + wages.due,
    pays: mortgage.pays + wages.pays,
    left: mortgage.left + wages.left,
    ...{ money: moneyOf(state), canClose: player.reads === 0 },
  }
}

/** Something in the shop. */
export type ItemHud = Readonly<{
  id: ItemId
  price: number
  isOwned: boolean
  /** How much more money it takes to buy it. */
  missing: number
  canBuy: boolean
}>

export type ShopHud = Readonly<{
  money: number
  items: readonly ItemHud[]
  canClose: boolean
}>

export const shopFor = (
  state: GameState,
  player: Player,
  config: Config,
): ShopHud | null => {
  if (pageOf(player) !== "shop") return null
  const money = moneyOf(state)
  const canClose = player.reads === 0
  const buyable = buyableFor(state, player, config)
  const items = itemsIn(config).map((id): ItemHud => {
    const { price } = config.shop[id]
    const isOwned = hasItem(player, id)
    return {
      ...{ id, price, isOwned },
      missing: isOwned ? 0 : Math.max(0, price - money),
      canBuy: canClose && buyable.includes(id),
    }
  })
  return { money, items, canClose }
}

/**
 * - reading: they have the report on the day open, or what comes after it
 * - waiting: they are in bed, and somebody else isn't
 * - night: everybody is, and it goes by
 */
export type InBedHud = "reading" | "waiting" | "night"

export const inBedFor = (
  state: GameState,
  { inBed, reads }: Player,
): InBedHud | null => {
  if (inBed === undefined) return null
  if (reads !== undefined) return "reading"
  return isNight(state) ? "night" : "waiting"
}

/** For how many minutes of the clock they are told that they can go to bed: 9 seconds. */
const TELLS_BEDTIME = 15

/** Whether one could go to bed since just now. */
export const isLateNow = (state: GameState, config: Config) => {
  const before = { ...state, step: state.step - stepsIn(TELLS_BEDTIME, config) }
  return (
    state.playFrom !== null &&
    isBedtime(state, config) &&
    !isBedtime(before, config)
  )
}
