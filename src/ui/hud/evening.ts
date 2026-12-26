import { priceOfNight } from "@/src/sim/betterBeds"
import { ceremonyAt, ceremonyOf, type Revealed } from "@/src/sim/ceremony"
import { letterOn, type BankLetter } from "@/src/sim/stories/letters"
import {
  eveningBill,
  moneyOf,
  mortgageOf,
  mortgageDueOn,
  fineOf,
  wagesOf,
} from "@/src/sim/money"
import {
  buyableFor,
  isWorthALook,
  leavesFor,
  missingFor,
  saleForBill,
  type Missing,
  type ShelfId,
  type Ware,
} from "@/src/sim/shop"
import { dayReportOf, pageOf, type DayReport } from "@/src/sim/report"
import { isBedtime, isNight } from "@/src/sim/bedtime"
import { strayOf } from "@/src/sim/sleepwalking"
import {
  clockAt,
  minutesIntoDay,
  stepsIn,
  timeOf,
  type Clock,
} from "@/src/sim/clock"
import {
  CHEF,
  chefPayOn,
  cleanerPayOn,
  cleanersIn,
  hirePayOn,
  type Hand,
  type LYLE,
} from "@/src/sim/hiring"
import { isCellarOpen } from "@/src/sim/cellar"
import { isAnyLeft, stockOf, type Stock } from "@/src/sim/junk"
import type { Config } from "@/src/sim/config"
import type { GameState, Player } from "@/src/sim/state"
import { forecastFor, type Forecast } from "@/src/sim/weather"
import { valuedOn } from "@/src/sim/valued"
import type { World } from "@/src/sim/world"
import type { CheckedOut, Leaving, RoomName, Undone } from "../words"
import { nameOf, numberOf } from "./places"

/** What is left undone and who leaves next, with each room by what it is called. */
const namedIn = (
  world: World,
  state: GameState,
  {
    undone,
    lacks,
    binsLeft,
    leaving,
  }: Pick<DayReport, "undone" | "lacks" | "binsLeft" | "leaving">,
  config: Config,
) => ({
  undone: undone.map((room) => ({
    ...nameOf(world, room),
    price: priceOfNight(state, room, config),
    lacks: lacks[room],
  })),
  binsLeft: binsLeft.map((room) => nameOf(world, room)),
  leaving: leaving.map(({ room, about }) => ({
    ...{ ...nameOf(world, room), about },
  })),
})

/** The report on the day, with each room by what it is called. */
export type ReportHud = Pick<DayReport, "taken" | "forTrain"> &
  Readonly<{
    checkedOut: readonly (CheckedOut &
      Pick<
        DayReport["checkedOut"][number],
        "fullPrice" | "reasons" | "review"
      >)[]
    undone: readonly Undone[]
    binsLeft: readonly RoomName[]
    /** Who checks out tomorrow, with about how much that brings. */
    leaving: readonly Leaving[]
    /** When the garbage truck comes tomorrow. It is missing if it doesn't. */
    truckAt?: Pick<Clock, "hour" | "minute">
    /** What was paid for something else. It is missing if nothing was. */
    tips?: number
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
  const { truckAt, tips, ...report } = dayReportOf(world, state, inBed, config)
  // Who has just fallen asleep on the floor is seen there first.
  if (reads > ceremonyOf(report.checkedOut, config).steps) return null
  return {
    ...{ ...report, ...namedIn(world, state, report, config) },
    ...(truckAt !== undefined && {
      truckAt: clockAt(stepsIn(truckAt - config.startMinute, config), config),
    }),
    ...(tips > 0 && { tips }),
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
  /** What the bank's valuer has added to that. */
  valued: number
  wages: number
  /** And for the handyman, if he was hired for it. */
  lyle: number
  /** And for each who cleans a wing, and the chef, of those who were. */
  hands: readonly Readonly<{ id: Exclude<Hand, typeof LYLE>; pay: number }>[]
  /** What the health inspector has fined the inn on that day. */
  fine: number
  before: number
  /** All of that, how much of it is paid now, and what is left then. */
  due: number
  pays: number
  left: number
  money: number
  /** What wood and metal can be sold for towards it, or null. */
  sells: number | null
  /** What the mortgage alone will be for the next day. */
  tomorrow: number
  /** What the weather will be then, if there is anything to say of it. */
  forecast: Forecast | null
  /** What the bank writes, if it does. */
  letter: BankLetter | null
  canClose: boolean
}>

export const mortgageFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): MortgageHud | null => {
  if (pageOf(player) !== "mortgage") return null
  const day = player.inBed ?? 0
  const { before, due, pays, left } = eveningBill(state, day, config)
  const staff = wagesOf(state, day, config).today
  const lyle = Math.min(staff, hirePayOn(state, day, config))
  const hands = [
    ...cleanersIn(config).map((id) => ({
      ...{ id, pay: cleanerPayOn(state, id, day, config) },
    })),
    { id: CHEF, pay: chefPayOn(state, day, config) },
  ].filter(({ pay }) => pay > 0)
  const theirs = hands.reduce((sum, { pay }) => sum + pay, 0)
  const { today } = mortgageOf(state, day, config)
  const valued = Math.min(valuedOn(state, day, config), today)
  return {
    ...{ mortgage: today - valued, valued },
    ...{ wages: Math.max(0, staff - lyle - theirs), lyle, hands },
    fine: fineOf(state, day, config).today,
    ...{ before, due, pays, left },
    ...{
      money: moneyOf(state),
      tomorrow: mortgageDueOn(state, day + 1, config),
    },
    sells: saleForBill(world, state, day, config)?.pays ?? null,
    forecast: forecastFor(day + 1, config),
    letter: letterOn(state, day, config),
    canClose: player.reads === 0,
  }
}

/**
 * How many rooms a wing has, how many of those are boarded up, and for how long it is built,
 * and whether it is a floor above another.
 */
type AboutWing = Readonly<Record<"rooms" | "boarded" | "days", number>> &
  Readonly<{ isFloor: boolean }>
type Shown<W> = W extends Readonly<{ kind: "wing" }> ? W & AboutWing : W

/** Something in the shop, with the number of the room if it is a repair. */
export type ItemHud = Shown<Ware> &
  Readonly<{
    /** How much more it takes to buy it. */
    missing: Missing
    canBuy: boolean
  }>

export type ShopHud = Readonly<{
  money: number
  /** What is still owed after the bill of that evening. */
  owes: number
  /** What there is of wood and metal, while the cellar is open and not all used up. */
  stock: Stock | null
  shelves: readonly Readonly<{
    id: ShelfId
    /** Its first page among all of them, and how many it has. */
    from: number
    pages: number
    /** Whether there is something new on it that they can pay for. */
    hasNews: boolean
  }>[]
  /** The pages of all shelves, one after another. */
  leaves: readonly Readonly<{ shelf: ShelfId; items: readonly ItemHud[] }>[]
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
  const itemOf = (ware: Ware): ItemHud => {
    const about = {
      missing: missingFor(world, state, ware, config),
      canBuy: canClose && buyable.some(({ id }) => id === ware.id),
    }
    if (ware.kind === "wing") {
      const { guestRooms, boardedUp, over } = world.wings![ware.wing]
      return {
        ...{ ...ware, ...about, days: config.wing.buildDays },
        ...{ rooms: guestRooms.length, boarded: boardedUp.length },
        isFloor: over !== undefined,
      }
    }
    return ware.kind === "repair"
      ? { ...ware, ...about, room: numberOf(world, ware.room) }
      : { ...ware, ...about }
  }
  const leaves = leavesFor(world, state, player, config)
  const shelves = [...new Set(leaves.map(({ shelf }) => shelf))].map((id) => {
    const its = leaves.filter(({ shelf }) => shelf === id)
    return {
      ...{ id, from: leaves.indexOf(its[0]), pages: its.length },
      hasNews: its.some(({ wares }) =>
        wares.some((ware) => isWorthALook(world, state, player, ware, config)),
      ),
    }
  })
  return {
    ...{ money, shelves, canClose },
    owes: eveningBill(state, player.inBed ?? 0, config).due,
    stock:
      isCellarOpen(state, config) && isAnyLeft(world, state, config)
        ? stockOf(world, state, config)
        : null,
    leaves: leaves.map(({ shelf, wares }) => ({
      ...{ shelf, items: wares.map(itemOf) },
    })),
  }
}

/**
 * What the other players are at, for who has one of these pages open: one is still up, or
 * reads too, or else all are ready for the next day.
 */
export type OthersHud = "up" | "reading" | "ready"

/** It is null for who plays alone, and while nobody else is there. */
export const othersFor = (
  { players }: Pick<GameState, "players">,
  playerId: string,
): OthersHud | null => {
  const others = players.filter(({ id, away }) => id !== playerId && !away)
  if (others.length === 0) return null
  if (others.some(({ inBed }) => inBed === undefined)) return "up"
  return others.some(({ reads }) => reads !== undefined) ? "reading" : "ready"
}

/**
 * - reading: they have the report on the day open, or what comes after it
 * - waiting: they are in bed, and somebody else isn't
 * - waitingToRead: somebody else is too, but still has a page open
 * - disturbed: a guest is about in their sleep, and the night waits for that
 * - night: everybody is, and it goes by
 */
export type InBedHud =
  "reading" | "waiting" | "waitingToRead" | "disturbed" | "night"

export const inBedFor = (
  state: GameState,
  { id, inBed, reads }: Player,
): InBedHud | null => {
  if (inBed === undefined) return null
  if (reads !== undefined) return "reading"
  if (strayOf(state)) return "disturbed"
  if (isNight(state)) return "night"
  return othersFor(state, id) === "reading" ? "waitingToRead" : "waiting"
}

/** For how many minutes of the clock they are told of such a time: 9 seconds. */
const TELLS_BEDTIME = 15

/** Whether something of the evening is so since just now. */
const isSoSinceNow = (
  state: GameState,
  config: Config,
  isSo: (state: GameState) => boolean,
) => {
  const before = { ...state, step: state.step - stepsIn(TELLS_BEDTIME, config) }
  return state.playFrom !== null && isSo(state) && !isSo(before)
}

/** Whether one could go to bed since just now. */
export const isLateNow = (state: GameState, config: Config) =>
  isSoSinceNow(state, config, (at) => isBedtime(at, config))

/** Whether there is just an hour left before who is up falls asleep: see onTheFloor.ts. */
export const isLastCallNow = (state: GameState, config: Config) =>
  isSoSinceNow(
    state,
    config,
    (at) =>
      isBedtime(at, config) &&
      minutesIntoDay(timeOf(at, config), config) >=
        config.bedtime.falls.warnsAt,
  )
