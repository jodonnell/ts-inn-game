import { newcomer } from "./arrivals"
import { wayToBed } from "./beds"
import { brokenIn } from "./boards"
import { billOf, fullPriceOf } from "./checkingOut"
import { stepsIn, timeOf } from "./clock"
import { sweptUntil } from "./cobwebs"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import { endingStartOf, VISITOR } from "./ending"
import { MOUSE } from "./fears"
import { tipFor } from "./money"
import { reservedIn } from "./morningPlan"
import { roomsToGiveIn } from "./openRooms"
import { freshPot, withCupTaken } from "./pot"
import type { GameState, Guest, KeyHolder, Laundry, Payment } from "./state"
import { reasonsOf, starsOf } from "./stays"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A new game that begins on the second day, for who has played the first often enough: on
 * the evening before it, with the report on the first day open, so that its money can be
 * spent. The inn is put together as two decent players usually leave it by an hour before
 * the ending, and played from there with nobody doing anything. How that is was counted
 * with the bots of scripts/count.
 */

/** From when it is played, in minutes before the ending of the first day begins. */
// Long enough for guests to be wherever they are of an evening
const BEFORE = 60

/** How many steps whoever has reserved a room waits for its key. */
const WAITS = 200

/** How much of all broken boards and cobwebs players get round to, in percent. */
const SEEN_TO = { boards: 25, webs: 20 }

/** What is left of the rubbish of the day: so many bags in each big can. */
const IN_CAN = 1

/** What each has seen by now of what is wrong with the inn. */
const SEEN = {
  // They have had their room made up, too.
  wasHere: { sawCobwebs: true, sawBrokenFloor: true, madeUp: true },
  walkIn: { sawBrokenFloor: true, sawMouse: true },
  cameLater: { sawCobwebs: true },
} as const satisfies Readonly<Record<string, Partial<Guest>>>

type Options = Readonly<{ seed: number; players: readonly string[] }>

/** Somebody who has slept until they were rested, and has been up since. */
const rested = (guest: Guest, { tiredness, startMinute }: Config): Guest => {
  const { level, falls } = guest.tired
  const { restedAt } = tiredness
  const sleeps = Math.ceil(Math.max(0, level - restedAt) / falls)
  const tired = {
    ...{ ...guest.tired, isFalling: false },
    ...{ level: Math.min(level, restedAt), at: startMinute + sleeps },
  }
  return { ...guest, tired }
}

/** Somebody who has settled in, and reads in bed, content for now. */
const settledIn = (
  world: World,
  { doors }: GameState,
  before: Guest,
  room: string,
  now: number,
  config: Config,
): Guest => {
  const {
    abed: _,
    hungover: __,
    mudLeft: ___,
    hallMud: ____,
    ...guest
  } = before
  void [_, __, ___, ____]
  const { guestDestination } = world.guestRooms[room]
  // Those who slept here have a side of the bed already.
  const place = guest.wasHere
    ? guest.place
    : wayToBed(world, doors, room, guestDestination, config)!.down
  return {
    ...{ ...guest, room, place, plan: "stay", doing: "reading" },
    ...{ wet: false, waited: 0 },
    restless: { ...guest.restless, level: 0, at: now },
    ...(guest.craving && { craving: { ...guest.craving, level: 0, at: now } }),
  }
}

/** Whoever had a mouse in their room, which was out before it cost them anything. */
const helped = (
  { mice }: GameState,
  guest: Guest,
  room: string,
  config: Config,
): Guest => {
  if (!Object.hasOwn(mice, room)) return guest
  const { atOnceMinutes } = MOUSE.rulesOf(config)
  const mouseSteps = stepsIn(atOnceMinutes, config) + 1
  return { ...guest, mouseSteps, helpedAt: mouseSteps }
}

/** What those paid who checked out: the first of them had seen too many cobwebs. */
const paidBy = (
  game: GameState,
  left: readonly Guest[],
  config: Config,
): readonly Payment[] => {
  const { from, to } = config.checkOut
  return left.map((each, i) => {
    const guest: Guest = i === 0 ? { ...each, sawCobwebs: true } : each
    const stars = starsOf(guest, config)
    const at = from + ((to - from) * (i + 1)) / (left.length + 1)
    return {
      ...{ guest: guest.id, room: guest.room!, stars },
      amount: billOf(guest, config) + tipFor(game, stars, config),
      fullPrice: fullPriceOf(guest, config),
      reasons: reasonsOf(guest, config),
      paidAt: stepsIn(at - config.startMinute, config),
    }
  })
}

/** The sheets and towels of those who left are clean by now, and still in the machines. */
const washed = (
  laundry: Laundry,
  left: number,
  now: number,
): GameState["laundry"] => {
  const loads = Math.min(2, left, laundry.sheets, laundry.towels)
  const load = { sheets: 1, towels: 1, until: now }
  return {
    ...laundry,
    ...{ sheets: laundry.sheets - loads, towels: laundry.towels - loads },
    ...{ washer: loads > 0 ? load : null, dryer: loads > 1 ? load : null },
  }
}

/** So many percent of what is broken or dirty, in these rooms first. */
const seenTo = (
  world: World,
  first: readonly string[],
  percent: number,
  idsIn: (room: World["rooms"][string]) => readonly string[],
): readonly string[] => {
  const all = [...new Set([...first, ...Object.keys(world.rooms)])].flatMap(
    (room) => idsIn(world.rooms[room]),
  )
  return all.slice(0, Math.round((all.length * percent) / 100))
}

/** The inn that evening, a while before somebody comes for the room that is reserved. */
const eveningBefore = (
  world: World,
  options: Options,
  config: Config,
): GameState => {
  const game = createGame(world, options)
  const begins = config.ending.from - BEFORE
  const stepAt = (minute: number) =>
    stepsIn(minute - config.startMinute, config)
  const step = stepAt(begins)
  const now = Math.floor(timeOf({ step, playFrom: 0 }, config))
  const settled = (guest: Guest, room: string) =>
    helped(game, settledIn(world, game, guest, room, now, config), room, config)

  const reserved = reservedIn(world)?.room
  const left = game.guests.filter((each) => each.wasHere && each.checksOut <= 0)
  const staying = game.guests.filter(({ id }) =>
    left.every((each) => each.id !== id),
  )
  const sleepers = staying.flatMap((guest) =>
    guest.wasHere && guest.room !== null
      ? [
          {
            ...settled(rested(guest, config), guest.room),
            ...SEEN.wasHere,
          },
        ]
      : [],
  )
  const free = roomsToGiveIn(world, game, config).filter(
    (room) =>
      room !== reserved && !sleepers.some((guest) => guest.room === room),
  )
  // The last room to be ready is for who was there first
  const walkIns = staying
    .filter(({ wasHere }) => !wasHere)
    .slice(0, free.length)
    .map((guest, i) => ({
      ...settled(rested(guest, config), free[free.length - 1 - i]),
      ...SEEN.walkIn,
    }))
  // Those who came first gave up, as no room was ready yet.
  const { due } = game.arrivals
  const roomsLeft = free.slice(0, free.length - walkIns.length)
  const gaveUp = Math.max(0, due.length - roomsLeft.length)
  const came = due.slice(gaveUp).reduce(
    (all, time, i) => {
      const { guest, random } = newcomer(
        world.wayOut ?? world.desk,
        {
          ...{ ...game, ...all, step: stepAt(time) },
          arrivals: { ...game.arrivals, came: gaveUp + i },
        },
        config,
      )
      const settledGuest = {
        ...settled(guest, roomsLeft[i]),
        ...SEEN.cameLater,
      }
      return { guests: [...all.guests, settledGuest], random }
    },
    {
      guests: [...walkIns, ...sleepers] as readonly Guest[],
      random: game.random,
    },
  )

  const holderOf = (room: string): KeyHolder => {
    if (room === reserved) return { kind: "guest", id: VISITOR }
    const guest = came.guests.find((each) => each.room === room)
    return guest ? { kind: "guest", id: guest.id } : "rack"
  }
  // Rooms that were turned over were looked at first.
  const turnedOver = left.flatMap(({ room }) => {
    const { bathroom } = world.guestRooms[room!]
    return bathroom === undefined ? [room!] : [room!, bathroom]
  })
  const broken = brokenIn(world)
  const boards = seenTo(world, turnedOver, SEEN_TO.boards, ({ boards = [] }) =>
    boards.flatMap(({ id }) => (broken.has(id) ? [id] : [])),
  )
  const swept = seenTo(world, turnedOver, SEEN_TO.webs, ({ webs = [] }) =>
    webs.map(({ id }) => id),
  ).reduce(
    (all, id) => {
      const { backAt, random } = sweptUntil(now, all.random, config)
      return { webs: { ...all.webs, [id]: { backAt } }, random }
    },
    { webs: {} as GameState["webs"], random: came.random },
  )
  const { wind, quiet } = config.firstDay
  const asks = endingStartOf("asks", { playFrom: 0, visit: null }, config)
  return {
    ...{ ...game, ...swept, step, guests: came.guests, mud: [] },
    arrivals: { ...game.arrivals, came: due.length, due: [] },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    power: { back: Math.min(step, stepAt(quiet)) },
    wind: { blows: stepAt(wind), again: stepAt(wind), over: stepAt(wind) },
    // Their key is as good as theirs.
    visit: { served: asks + WAITS },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, holderOf(room)]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [
        id,
        id === world.coffee?.machine
          ? withCupTaken(freshPot(game, config))
          : { done: true, work: 0 },
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((room) => [room, 0])),
    cans: Object.fromEntries(
      Object.keys(game.cans).map((room) => [room, IN_CAN]),
    ),
    laundry: washed(game.laundry, left.length, now),
    boards: Object.fromEntries(boards.map((id) => [id, "mended"])),
    payments: paidBy(game, left, config),
  }
}

/** A new game that begins with the report on its first day. */
export const secondDay = (
  world: World,
  options: Options,
  config: Config = CONFIG,
): GameState => {
  let state = eveningBefore(world, options, config)
  while (state.players.some(({ inBed }) => inBed === undefined))
    state = tick(world, state, {}, config)
  return state
}
