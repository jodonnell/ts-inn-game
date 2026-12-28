import { priceOfNight } from "@/src/sim/betterBeds"
import { ceremonyAt, ceremonyOf, type Revealed } from "@/src/sim/ceremony"
import { moneyOf, wagesOf } from "@/src/sim/money"
import {
  buyableFor,
  isWorthALook,
  leavesFor,
  missingFor,
  type Missing,
  type ShelfId,
  type Ware,
} from "@/src/sim/shop"
import { dayReportOf, pageOf, type DayReport } from "@/src/sim/report"
import { isBedtime, isNight } from "@/src/sim/bedtime"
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
  LYLE,
} from "@/src/sim/hiring"
import { isCellarOpen } from "@/src/sim/cellar"
import { isAnyLeft, stockOf, type Stock } from "@/src/sim/junk"
import type { Config } from "@/src/sim/config"
import type { GameState, Player } from "@/src/sim/state"
import { forecastFor, type Forecast } from "@/src/sim/weather"
import type { World } from "@/src/sim/world"
import type { CheckedOut, Leaving, RoomName, StaffId, Undone } from "../words"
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

/** What the staff is owed on an evening. What is nothing isn't told. */
type StaffHud = Readonly<{
  /** Each of them, with what they are paid for that day, */
  paid: readonly Readonly<{ id: StaffId; pay: number }>[]
  /** what is left from the days before, */
  before: number
  /** and what there isn't enough money for now. */
  left: number
}>

const staffFor = (state: GameState, day: number, config: Config): StaffHud => {
  const { today, before, left } = wagesOf(state, day, config)
  const hired = [
    { id: LYLE, pay: hirePayOn(state, day, config) },
    ...cleanersIn(config).map((id) => ({
      ...{ id, pay: cleanerPayOn(state, id, day, config) },
    })),
    { id: CHEF, pay: chefPayOn(state, day, config) },
  ]
  const theirs = hired.reduce((sum, { pay }) => sum + pay, 0)
  return {
    paid: [
      { id: "sally" as const, pay: Math.max(0, today - theirs) },
      ...hired,
    ].filter(({ pay }) => pay > 0),
    ...{ before, left },
  }
}

/** The report on the day, with each room by what it is called. */
export type ReportHud = Pick<DayReport, "taken"> &
  Readonly<{
    checkedOut: readonly (CheckedOut &
      Pick<DayReport["checkedOut"][number], "fullPrice" | "reasons">)[]
    undone: readonly Undone[]
    binsLeft: readonly RoomName[]
    /** Who checks out tomorrow, with about how much that brings. */
    leaving: readonly Leaving[]
    /** When the garbage truck comes tomorrow. It is missing if it doesn't. */
    truckAt?: Pick<Clock, "hour" | "minute">
    /** What was paid for something else. It is missing if nothing was. */
    tips?: number
    staff: StaffHud
    /** What the weather will be tomorrow, if there is anything to say of it. */
    forecast: Forecast | null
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
    staff: staffFor(state, inBed, config),
    forecast: forecastFor(inBed + 1, config),
    revealed: ceremonyAt(report.checkedOut, reads, config),
    checkedOut: report.checkedOut.map((each) => ({
      ...{ ...each, room: numberOf(world, each.room) },
    })),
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
  /** What the staff is still owed after that evening. */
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
    owes: wagesOf(state, player.inBed ?? 0, config).due,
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
 * - night: everybody is, and it goes by
 */
export type InBedHud = "reading" | "waiting" | "waitingToRead" | "night"

export const inBedFor = (
  state: GameState,
  { id, inBed, reads }: Player,
): InBedHud | null => {
  if (inBed === undefined) return null
  if (reads !== undefined) return "reading"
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
  return isSo(state) && !isSo(before)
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
