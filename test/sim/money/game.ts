import {
  CONFIG,
  type ExtraId,
  type InnItemId,
  type ItemId,
} from "@/src/sim/config"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import { hasExtraOn } from "@/src/sim/extras"
import type { PlayerInput } from "@/src/sim/input"
import { amountFor, eveningBill, moneyOf } from "@/src/sim/money"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { dayReportOf } from "@/src/sim/report"
import { innWorld as inn } from "@/src/sim/rooms"
import { isBehindCounter } from "@/src/sim/standing"
import type { GameState, Payment } from "@/src/sim/state"
import { isStayingOn, starsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"
import { dusted } from "../../dusted"
import { LEVELS, type LevelId } from "./levels"
import { playerWith, type Buy, type Plan } from "./player"

/*
 * Games by a player who plays by rules, and what each evening came to. Every game goes on
 * from the shop of an evening, so that several can go on from the same one, and differ
 * only by what is bought or given there.
 */

/** What an evening came to, once the bill is paid and before anything is bought. */
export type Evening = Readonly<{
  /** Counted from Friday, which is 0. */
  day: number
  /** What there is to spend, and what is still owed to Sally and the bank. */
  money: number
  owed: number
  /** What guests paid that day, and what they would have with 4 stars. */
  taken: number
  fullPrice: number
  /** By who checked out: the price of all their nights, their stars, and all their reasons. */
  prices: readonly number[]
  stars: readonly number[]
  reasons: readonly string[]
  /** What those who are there would pay for their nights until the morning. */
  toCome: number
  /** How many rooms could be given, and how many have a guest that night. */
  rooms: number
  slept: number
  /** Rooms that aren't made up, and patches of mud. */
  undone: number
  mud: number
  /** Who left without a room: turned away, or tired of waiting. */
  turnedAway: number
  gaveUp: number
  /** For how many seconds of play they waited at the desk by day with nothing to do. */
  idle: number
  /** How often they made coffee. */
  pots: number
  /** What was bought or agreed on then. */
  bought: readonly Buy[]
}>

export type Played = Readonly<{
  evenings: readonly Evening[]
  /** The game in the shop of each, before anything is bought. */
  shops: readonly GameState[]
}>

export type GameToPlay = Readonly<{
  level: LevelId
  seed: number
  plan: Plan
  /** The last evening to tell of. */
  until: number
}>

export const PLAYER = "ann"

/** What is counted from one evening to the next. */
const NONE = { turnedAway: 0, gaveUp: 0, idle: 0, pots: 0 }

/** From when until when a day is counted for which they are up in any case. */
const BY_DAY = { from: CONFIG.bedtime.wakeAt, to: CONFIG.bedtime.from }

/** Whether a player stands behind the desk and does nothing, by day. */
const isIdle = (state: GameState, input: PlayerInput): boolean => {
  const [{ place, talk, inBed }] = state.players
  const minute = minutesIntoDay(timeOf(state, CONFIG), CONFIG)
  return (
    minute >= BY_DAY.from &&
    minute < BY_DAY.to &&
    inBed === undefined &&
    talk === undefined &&
    isBehindCounter(inn, place) &&
    input.moveX === 0 &&
    input.moveY === 0 &&
    !input.interactHeld
  )
}

const isPotMade = (before: GameState, after: GameState) => {
  const id = inn.coffee?.machine
  return (
    id !== undefined && !before.fixtures[id].done && after.fixtures[id].done
  )
}

const eveningOf = (
  state: GameState,
  day: number,
  counted: typeof NONE,
): Omit<Evening, "bought"> => {
  const { taken, checkedOut, undone } = dayReportOf(inn, state, day, CONFIG)
  const staying = state.guests.filter(isStayingOn)
  return {
    ...{ day, money: moneyOf(state), taken, ...counted },
    idle: counted.idle / CONFIG.stepsPerSecond,
    owed: eveningBill(state, day, CONFIG).left,
    fullPrice: checkedOut.reduce((sum, each) => sum + each.fullPrice, 0),
    prices: checkedOut.map(({ fullPrice }) => fullPrice),
    stars: checkedOut.map(({ stars }) => stars),
    reasons: checkedOut.flatMap(({ reasons }) => reasons),
    toCome: staying.reduce((sum, guest) => {
      const { cameOn, checksOut, room } = guest
      const nights = Math.min(day + 1, checksOut) - cameOn
      const price = nights * CONFIG.roomPrices[room!]
      return sum + amountFor(price, starsOf(guest, CONFIG), CONFIG)
    }, 0),
    rooms: roomsToGiveIn(inn, state).length,
    slept: new Set(staying.map(({ room }) => room)).size,
    ...{ undone: undone.length, mud: state.mud.length },
  }
}

/** What is there on the evening of a day that wasn't before: bought, or agreed on. */
const boughtSince = (
  before: GameState,
  after: GameState,
  day: number,
): readonly Buy[] => {
  const ownsOf = ({ players: [{ owns = [] }] }: GameState) => owns
  const extrasOf = (state: GameState) =>
    (Object.keys(state.extras) as ExtraId[]).filter((id) =>
      hasExtraOn(state, id, day + 1),
    )
  const repairs =
    Object.keys(after.reopensOn).length - Object.keys(before.reopensOn).length
  return [
    ...ownsOf(after).slice(ownsOf(before).length),
    ...after.innOwns.slice(before.innOwns.length),
    ...extrasOf(after).filter((id) => !extrasOf(before).includes(id)),
    ...Array.from({ length: repairs }, () => "repair" as const),
  ]
}

/** Plays on from a state, and tells of each evening from then until the last. */
export const playEvenings = (
  start: GameState,
  { level, seed, plan, until }: GameToPlay,
): Played => {
  const seen = { state: start }
  const evenings: Evening[] = []
  const isInShop = ({ players: [{ page }] }: GameState) => page === "shop"
  /** Anew each day, so that a game goes on the same from any evening. */
  const playerFor = (day: number) =>
    playerWith(
      ...([seen, PLAYER, inn, LEVELS[level], seed * 100 + day] as const),
      plan,
    )
  let player = playerFor(-1)
  const shops: GameState[] = []
  let counted = NONE
  const add = (more: Partial<typeof NONE>) => {
    counted = Object.fromEntries(
      Object.entries(counted).map(([key, value]) => [
        key,
        value + (more[key as keyof typeof NONE] ?? 0),
      ]),
    ) as typeof NONE
  }
  const step = () => {
    const before = seen.state
    const value = player.next().value as PlayerInput
    seen.state = tick(inn, before, { [PLAYER]: value })
    if (isIdle(before, value)) add({ idle: 1 })
    if (isPotMade(before, seen.state)) add({ pots: 1 })
    for (const guest of seen.state.guests) {
      if (guest.plan !== "leave" || guest.room !== null) continue
      const was = before.guests.find(({ id }) => id === guest.id)
      if (was?.plan === "leave") continue
      const isTired = guest.says?.line === "givesUp"
      add(isTired ? { gaveUp: 1 } : { turnedAway: 1 })
    }
  }
  for (;;) {
    while (!isInShop(seen.state)) step()
    const shop = seen.state
    const day = shop.players[0].inBed!
    shops.push(shop)
    player = playerFor(day)
    const evening = eveningOf(shop, day, counted)
    counted = NONE
    while (isInShop(seen.state)) step()
    const bought = boughtSince(shop, seen.state, day)
    evenings.push({ ...evening, bought })
    if (day >= until) return { evenings, shops }
  }
}

/** What an inn can be given for nothing, to see what it is worth. */
export type Gift = Readonly<{
  /** As much more money as makes it so much. */
  money?: number
  /** So many of the rooms that the storm has closed are repaired. */
  rooms?: number
  inn?: readonly InnItemId[]
  own?: readonly ItemId[]
  /** These still cost what they do each day. */
  extras?: readonly ExtraId[]
  /** No cobwebs and no broken floorboards, for good. */
  mended?: true
}>

/** The state with this given on the evening of a day, as if it had been bought. */
export const given = (
  world: World,
  state: GameState,
  gift: Gift,
  day: number,
): GameState => {
  const repaired = Object.keys(world.guestRooms)
    .filter((room) => world.guestRooms[room].closesOn !== undefined)
    .slice(0, gift.rooms ?? 0)
  const more = Math.max(0, (gift.money ?? 0) - moneyOf(state))
  const [room] = Object.keys(world.guestRooms)
  const present: Payment = {
    ...{ guest: "present", room, amount: more, fullPrice: more },
    ...{ stars: 4, reasons: [], paidAt: 1 },
  }
  return {
    ...{ ...state, ...(gift.mended && dusted(world)) },
    // As if somebody had paid it on Friday, so that no later evening tells of it
    ...(more > 0 && { payments: [present, ...state.payments] }),
    reopensOn: {
      ...state.reopensOn,
      ...Object.fromEntries(repaired.map((room) => [room, day + 1])),
    },
    innOwns: [...state.innOwns, ...(gift.inn ?? [])],
    extras: {
      ...state.extras,
      ...Object.fromEntries((gift.extras ?? []).map((id) => [id, [day + 1]])),
    },
    players: gift.own
      ? state.players.map((each) => ({ ...each, owns: gift.own }))
      : state.players,
  }
}
