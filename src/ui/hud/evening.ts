import { ceremonyAt, type Revealed } from "@/src/sim/ceremony"
import {
  eveningBill,
  eveningsShort,
  moneyOf,
  mortgageOf,
  mortgageOn,
  wagesOf,
} from "@/src/sim/money"
import {
  buyableFor,
  isBought,
  priceOf,
  waresFor,
  type Ware,
} from "@/src/sim/shop"
import { dayReportOf, pageOf, type DayReport } from "@/src/sim/report"
import { isBedtime, isNight } from "@/src/sim/bedtime"
import { stepsIn } from "@/src/sim/clock"
import { hirePayOn, type HireId } from "@/src/sim/hiring"
import type { Config } from "@/src/sim/config"
import type { GameState, Player } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import type { CheckedOut, RoomName, Undone } from "../words"
import { nameOf, numberOf } from "./places"

/** What is left undone, with each room by what it is called. */
const namedIn = (
  world: World,
  { undone, binsLeft }: Pick<DayReport, "undone" | "binsLeft">,
  { roomPrices }: Config,
) => ({
  undone: undone.map((room) => ({
    ...nameOf(world, room),
    price: roomPrices[room],
  })),
  binsLeft: binsLeft.map((room) => nameOf(world, room)),
})

/** The report on the day, with each room by what it is called. */
export type ReportHud = Pick<DayReport, "taken" | "takenInAll"> &
  Readonly<{
    checkedOut: readonly (CheckedOut &
      Pick<DayReport["checkedOut"][number], "fullPrice" | "reasons">)[]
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
      ...{ ...each, room: numberOf(world, each.room) },
    })),
  }
}

/** What the inn costs on an evening, and what there is to pay it with. */
export type MortgageHud = Readonly<{
  /** For that day, for the inn and for Sally, and what is left from those before it. */
  mortgage: number
  wages: number
  /** And for the handyman, if he was hired for it. */
  lyle: number
  before: number
  /** All of that, how much of it is paid now, and what is left then. */
  due: number
  pays: number
  left: number
  money: number
  /** What the mortgage alone will be for the next day. */
  tomorrow: number
  /** On how many evenings in a row the bank isn't paid in full, for which it writes. */
  short: number
  canClose: boolean
}>

export const mortgageFor = (
  state: GameState,
  player: Player,
  config: Config,
): MortgageHud | null => {
  if (pageOf(player) !== "mortgage") return null
  const day = player.inBed ?? 0
  const { before, due, pays, left } = eveningBill(state, day, config)
  const staff = wagesOf(state, day, config).today
  const lyle = Math.min(staff, hirePayOn(state, day, config))
  return {
    mortgage: mortgageOf(state, day, config).today,
    ...{ wages: staff - lyle, lyle },
    ...{ before, due, pays, left },
    ...{ money: moneyOf(state), tomorrow: mortgageOn(day + 1, config) },
    short: eveningsShort(state, day, config),
    canClose: player.reads === 0,
  }
}

/** All but whom the shop has for hire, who isn't on the list of what can be bought. */
type Listed = Exclude<Ware, { kind: "hire" }>
const isListed = (ware: Ware): ware is Listed => ware.kind !== "hire"

/** Something in the shop, with the number of the room if it is a repair. */
export type ItemHud = Listed &
  Readonly<{
    /** How much more money it takes to buy it. */
    missing: number
    canBuy: boolean
  }>

/** Who is for hire beside it. */
export type HireHud = Readonly<{
  id: HireId
  isAgreed: boolean
  perDay: number
  canHire: boolean
}>

export type ShopHud = Readonly<{
  money: number
  items: readonly ItemHud[]
  hire: HireHud | null
  canClose: boolean
}>

export const shopFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): ShopHud | null => {
  if (pageOf(player) !== "shop") return null
  const money = moneyOf(state)
  const canClose = player.reads === 0
  const buyable = buyableFor(world, state, player, config)
  const wares = waresFor(world, state, player, config)
  const items = wares.filter(isListed).map((ware): ItemHud => {
    const about = {
      missing: isBought(ware) ? 0 : Math.max(0, priceOf(ware) - money),
      canBuy: canClose && buyable.some(({ id }) => id === ware.id),
    }
    return ware.kind === "repair"
      ? { ...ware, ...about, room: numberOf(world, ware.room) }
      : { ...ware, ...about }
  })
  const forHire = wares.find((ware) => ware.kind === "hire")
  const hire = forHire
    ? {
        ...{ id: forHire.id, isAgreed: forHire.isAgreed },
        ...{ perDay: forHire.perDay, canHire: canClose },
      }
    : null
  return { money, items, hire, canClose }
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
