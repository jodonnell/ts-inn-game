import type { LootId } from "@/src/outside/town/sim/place"
import { gapFor, hasSuch, whatIn } from "@/src/outside/town/sim/packing"
import { hasRoomFor } from "@/src/outside/town/sim/searching"
import type { FightInput } from "@/src/outside/combat/sim/yard/input"
import { NO_INPUT } from "@/src/shared/sim/input"
import type {
  FightingInputs,
  FightingInput,
} from "@/src/outside/combat/sim/yard/input"
import { innWorld } from "@/src/sim/rooms"
import type { Town, WholeState } from "@/src/game/sim/state"
import { isBuyer } from "@/src/game/sim/selling"
import { chestIn, hasAtHand } from "@/src/game/sim/storeroom"
import { isArm } from "@/src/outside/town/sim/arming"
import { inCells, partingOf } from "@/src/outside/town/sim/chest"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { tick } from "@/src/game/sim/tick"
import { actOf, placeOfTalker, type Act } from "@/src/game/sim/acts"
import {
  RESIDENTS,
  residentsIn,
  roomOf,
  withRoomFor,
} from "@/src/game/sim/residents"
import { lineOf } from "@/src/outside/town/sim/lines"
import type { RescuedId } from "@/src/outside/town/sim/place"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { bagBeside } from "@/src/outside/town/sim/bags"
import { CONFIG } from "@/src/sim/config"
import { dayOf, timeOf } from "@/src/sim/clock"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { byWorth, FOUND, takenUp } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import type { Spot } from "@/src/outside/town/sim/place"
import { bakesAt, besideBeds } from "@/src/game/sim/places"
import { isEmptied, spotBeside } from "@/src/outside/town/sim/searching"
import type { Night } from "@/src/outside/town/sim/state"
import { nightMinute } from "@/src/game/sim/stepTown"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { insideFrontDoor } from "@/src/sim/ways"
import { findRoom, type Place, type Point } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isHunter } from "@/src/outside/combat/sim/raid/moods"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import {
  along,
  farBetween,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { inHand, kitOf, roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { isClear, wayRound } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { spared } from "../../outside/town/sim/raidBots"
import { heldIn } from "@/src/game/sim/held"
import type { Guest } from "@/src/sim/state"
import { emptied, minuteOf } from "./days"
import { FLOOR, OPEN, stepTo, waysFrom } from "../../sim/bots"

/*
 * Bots that play the town as people might: by day they listen, look after who is hurt, serve
 * the bread and lie down until the evening. At night they look into some things on the way,
 * free whoever is shut in out there and see that they get home. They see who is near with nothing between, a
 * fifth of a second late, and don't aim quite right.
 */

const TILE = 3200
const SEES = 9 * TILE

export type Style = Readonly<{
  /** They see all so many steps late. */
  late: number
  /** How often they pull the trigger, of ten times that they could. */
  shoots: number
  /** How far off they aim, to either side. */
  off: number
  /** They go home at so many hearts, whatever they have. */
  careful: number
  /** Whether they roll out of the way at all. */
  canRoll: boolean
  /** So many things they look into on the way, before they free somebody and after. */
  looks: number
}>
export const CAREFUL: Style = {
  ...{ late: 5, shoots: 7, off: 130 },
  ...{ careful: 2, canRoll: true, looks: 5 },
}
export const CLUMSY: Style = {
  ...{ late: 8, shoots: 4, off: 230 },
  ...{ careful: 1, canRoll: false, looks: 5 },
}

const { ways, flights } = arenasOf(TOWN)
const { radius } = YARD.fighter

/* ---- Out there ---- */

const nearest = <T extends Point>(from: Point, all: readonly T[]): T | null =>
  all.reduce<T | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

const seenBy = (yard: Yard, own: Fighter): Foe[] =>
  Object.values(yard.foes).filter(
    (foe) => farBetween(foe, own) < SEES && isClear(flights, own, foe, 0),
  )

const WAYS = Array.from({ length: 16 }, (_, i) => (i * TURN) / 16)

/** How bad it is to be at a place soon. */
const dangerAt = (yard: Yard, foes: readonly Foe[], at: Point): number => {
  let sum = 0
  for (const foe of foes) {
    const far = farBetween(at, foe) / TILE
    sum += 7 / (0.3 + far * far)
    if (foe.does === "runs" || foe.does === "warns")
      for (let i = 1; i <= 5; i += 1) {
        const on = along(foe.way, i * TILE)
        const near = farBetween(at, { x: foe.x + on.x, y: foe.y + on.y }) / TILE
        if (near < 1.3) sum += 14 * (1.3 - near)
      }
  }
  for (const spit of Object.values(yard.spits))
    for (let i = 0; i <= 4; i += 1) {
      const on = along(spit.way, i * 0.8 * TILE)
      const near = farBetween(at, { x: spit.x + on.x, y: spit.y + on.y }) / TILE
      if (near < 1) sum += 9 * (1 - near)
    }
  for (const puddle of Object.values(yard.puddles))
    if (farBetween(at, puddle) < 1.1 * TILE) sum += 12
  return sum
}

const isInDanger = (yard: Yard, own: Point) =>
  Object.values(yard.foes).some(
    (foe) =>
      (foe.does === "runs" && farBetween(foe, own) < 2.7 * TILE) ||
      // One of clay lunges as soon as it has given its sign.
      (foe.kind === "clay" &&
        (foe.does === "warns" || foe.does === "runs") &&
        farBetween(foe, own) < 5 * TILE) ||
      (!isHunter(foe.kind) && farBetween(foe, own) < 1.15 * TILE),
  ) ||
  Object.values(yard.spits).some(
    (spit) => farBetween(spit, own) < (spit.is ? 8 : 1.7) * TILE,
  )

/** One pull for each shot, as soon as the pistol is ready for it. */
const canPull = ({ ready, pulls, loads }: Fighter, step: number): boolean =>
  step + 1 >= ready && pulls === undefined && loads === undefined

/** With no rounds left they go for who is nearest with the knife. */
const stabbing = (own: Fighter, foe: Foe, step: number): FightingInput => {
  const far = farBetween(own, foe) - YARD.foes[foe.kind].radius
  const isNear = far < RAID.arms.knife.reach + TILE / 4
  const aim = wayTo(own, foe)
  return {
    ...NO_INPUT,
    fight: {
      aim,
      ...(inHand(own) !== "knife" && { draws: 2 }),
      ...(isNear ? canPull(own, step) && { fires: true } : { way: aim }),
    },
  }
}

/** Shoots at who is nearest, and keeps away from all of them, but not from where they want to go. */
const fighting = (
  yard: Yard,
  own: Fighter,
  foes: readonly Foe[],
  goal: Point | null,
  { off, canRoll, shoots }: Style,
  id: string,
  step: number,
): FightingInput => {
  const foe = nearest(own, foes)!
  if (roundsOf(own).cartridges === 0) return stabbing(own, foe, step)
  const by = chance(yard.seed, `${id} off`, step >> 2, 2 * off + 1) - off
  let best = 0
  let least = Infinity
  for (const way of WAYS) {
    const on = along(way, 2.2 * TILE)
    const at = { x: own.x + on.x, y: own.y + on.y }
    const blocked = isClear(ways, own, at, radius) ? 0 : 30
    const to = goal ? farBetween(at, goal) / TILE : 0
    const danger = dangerAt(yard, foes, at) + blocked + to * 0.25
    if (danger < least) [best, least] = [way, danger]
  }
  return {
    ...NO_INPUT,
    fight: {
      ...{ aim: wayOf(wayTo(own, foe) + by), way: best },
      ...(canPull(own, step) &&
        chance(yard.seed, `${id} shoots`, step >> 2, 10) < shoots && {
          fires: true,
        }),
      ...(canRoll && isInDanger(yard, own) && { rolls: true }),
    },
  }
}

/** Beside something that can be looked into, where one can stand. */
const besideSpot = (spot: Spot): Point => {
  const { x, y } = middleOf(spot)
  const off = radius + 200
  return (
    [
      { x, y: spot.y + spot.height + off },
      { x: spot.x + spot.width + off, y },
      { x: spot.x - off, y },
      { x, y: spot.y - off },
    ].find((each) => isClear(ways, each, each, radius)) ?? { x, y }
  )
}
const DOOR = middleOf(TOWN.home.door)

const walking = (own: Fighter, to: Point, more: Partial<FightInput> = {}) => {
  const way = wayRound(ways, own, to, radius)
  return { ...NO_INPUT, fight: { aim: way, way, ...more } }
}

/** What they look into on this trip: what is on the way, and for the sake of who waits there not too much. */
const plannedIn = (night: Night, style: Style): readonly Spot[] => {
  // As far as whoever waits furthest of all, as somebody at the inn needs what lies there
  const furthest = Math.max(
    ...Object.values(TOWN.people).map((at) => farBetween(DOOR, at)),
  )
  const far = night.captive ? furthest + 6 * TILE : 60 * TILE
  const near = TOWN.spots
    .map((spot) => ({ spot, off: farBetween(DOOR, middleOf(spot)) }))
    .filter(({ spot, off }) => off < far && !isEmptied(night, spot.id))
    .toSorted((one, other) => one.off - other.off)
    .map(({ spot }) => spot)
  // They have heard of some things, and go for these first, wherever they are.
  return [
    ...near.filter(({ always }) => always !== undefined),
    ...near
      .slice(0, 9)
      .filter(
        ({ always, id }) =>
          always === undefined && chance(night.seed, id, 0, 9) < style.looks,
      ),
  ]
}

const searching = (night: Night, id: string): FightingInput => {
  const { spot } = night.searches[id]
  const { shown } = night.uncovered[spot]
  const lies = night.lies[spot] ?? []
  if (shown < lies.length) return NO_INPUT
  // What is worth more for its place takes the place of what is worth less.
  const pack = whatIn(night.packs[id])
  const best = lies
    .filter(
      (each): each is LootId =>
        each !== null && !hasSuch(night.packs[id], each),
    )
    .toSorted(byWorth)[0]
  const worst = pack
    .map((what, i) => ({ what, i }))
    .toSorted((a, b) => byWorth(b.what, a.what))[0]
  if (!best) return { ...NO_INPUT, choice: "leave" }
  if (hasRoomFor(night, id, best)) return { ...NO_INPUT, choice: "all" }
  return worst && byWorth(best, worst.what) < 0
    ? { ...NO_INPUT, choice: `drop ${worst.i}` }
    : { ...NO_INPUT, choice: "leave" }
}

export const outThere = (
  state: WholeState,
  /** What they see of the others, as it was a moment before. */
  before: WholeState,
  id: string,
  style: Style,
  left: Set<string>,
): FightingInput => {
  const { town, step } = state
  const old = before.yard ?? state.yard!
  const { foes: all, spits, puddles } = old
  const yard: Yard = { ...state.yard!, foes: all, spits, puddles }
  const night = town!.night!
  const own = yard.fighters[id]
  if (!isUp(own)) return NO_INPUT
  const foes = seenBy(yard, own)
  const nears = foes.filter((foe) => farBetween(foe, own) < 7.5 * TILE)
  const minute = nightMinute(state, TOWN_CONFIG)
  const { captive } = night
  const waitsAt = captive && TOWN.people[captive.who]
  const isTime = minute >= DAY.warns - 30
  const isHurt = own.hearts <= style.careful
  const follows = captive?.does === "follows" || captive?.does === "ducks"
  const isFull = takenUp(whatIn(night.packs[id])) >= night.places - 1
  const spots = plannedIn(night, style).filter((spot) => !left.has(spot.id))
  const own_ = night.bags.find(({ owner }) => owner === id) ?? night.bags[0]
  const isFriendDown = Object.values(yard.fighters).find(({ down }) => down)
  const goal: Point =
    (isFriendDown && !nears.length && isFriendDown) ||
    (isTime || isHurt || follows
      ? DOOR
      : own_ && !isFull
        ? own_
        : captive?.does === "waits" && (spots.length === 0 || isFull)
          ? waitsAt!
          : spots.length > 0 && !isFull
            ? besideSpot(spots[0])
            : DOOR)
  if (nears.length > 0) {
    if (canHelp(yard, id, YARD) && !isInDanger(yard, own))
      return { ...NO_INPUT, interactHeld: true, interactPressed: true }
    return fighting(yard, own, nears, goal, style, id, step)
  }
  if (canHelp(yard, id, YARD)) return { ...NO_INPUT, interactHeld: true }
  if (night.searches[id]) return searching(night, id)
  if (own.rounds < 6 && own.loads === undefined && kitOf(own).cartridges > 0)
    return walking(own, goal, { reloads: true })
  const pressing = { ...NO_INPUT, interactPressed: true, interactHeld: true }
  if (goal === own_ && bagBeside(night, own) !== null) return pressing
  if (goal === waitsAt && farBetween(own, goal) < 1.2 * TILE)
    return { ...NO_INPUT, interactHeld: true }
  if (goal !== DOOR && spots[0]) {
    if (spotBeside(TOWN, night, own)?.id === spots[0].id) return pressing
    // Something beside it is nearer, which they have left already.
    if (farBetween(own, besideSpot(spots[0])) < 0.3 * TILE)
      left.add(spots[0].id)
  }
  // Who they are with waits for them to come after, and for the other in the door.
  const isWith =
    captive !== undefined &&
    nearest(captive, Object.values(yard.fighters)) === own
  const isAhead = isWith && farBetween(captive, own) > 4 * TILE
  if (follows && isAhead && goal === DOOR) return NO_INPUT
  if (goal === DOOR && farBetween(own, DOOR) < 0.5 * TILE) return NO_INPUT
  return walking(own, goal)
}

/* ---- At the inn ---- */

const pressesFor = (
  state: WholeState,
  id: string,
  isIt: (act: Act) => boolean,
): FightingInput | null => {
  const player = state.players.find((each) => each.id === id)!
  const act = actOf(innWorld, state, player, TOWN_CONFIG)
  return act && isIt(act)
    ? { ...NO_INPUT, interactPressed: state.step % 8 === 0 }
    : null
}

const known = new Map<number, ReturnType<typeof waysFrom>>()
/** All ways from a place, with every door open. */
const waysOf = (place: Place) => {
  const cell = FLOOR.cellAt(place)
  const ways = known.get(cell) ?? waysFrom(OPEN, place)
  known.set(cell, ways)
  return ways
}
/** The nearest place to this one, in the same room, that one gets to. */
const besideOf = (ways: ReturnType<typeof waysFrom>, to: Place): number => {
  const room = findRoom(innWorld, to)
  const farOff = (cell: number) => farBetween(FLOOR.cells[cell].at, to)
  return ways.cells
    .filter((cell) => findRoom(innWorld, FLOOR.cells[cell].at) === room)
    .reduce((best, cell) => (farOff(cell) < farOff(best) ? cell : best))
}
const goals = new Map<string, number>()

/** On the way to somewhere, through doors that they open. */
const goesTo = (
  state: WholeState,
  id: string,
  to: Place | null,
): FightingInput => {
  if (!to) return NO_INPUT
  const player = state.players.find((each) => each.id === id)!
  const { tap } = interactionsOf(innWorld, state, player, TOWN_CONFIG)
  if (tap?.kind === "door" && !state.doors[tap.door])
    return { ...NO_INPUT, interactPressed: state.step % 8 === 0 }
  const ways = waysOf(player.place)
  const spot = `${to.x} ${to.y}`
  const goal = goals.get(spot) ?? besideOf(ways, to)
  goals.set(spot, goal)
  return stepTo(player.place, ways, goal, 260)
}

/** What the inn has no use for, but for its price. */
const TO_SELL: readonly LootId[] = ["tins", "silver", "painting"]
const lobby = findRoom(innWorld, innWorld.desk)
const chest = chestIn(innWorld)!

/** The first of these in their backpack or the chest, by the choice that sells it. */
const saleIn = ({ chest, packs }: Town, id: string): string | null => {
  const sells = (what: LootId) => TO_SELL.includes(what)
  const own = (packs[id] ?? []).findIndex(({ what }) => sells(what))
  if (own >= 0) return partingOf("sell", packs[id][own].what, own, false)
  const cells = inCells(chest)
  const at = cells.findIndex((what) => what !== null && sells(what))
  return at < 0 ? null : partingOf("sell", cells[at]!, at, true)
}

/**
 * They sell what has no use to whoever is up in the lobby, and put all else into the chest. Null
 * if there is nothing to be sold or put away, or nobody to buy it.
 */
const seesToThings = (state: WholeState, id: string): FightingInput | null => {
  const town = state.town!
  const sale = saleIn(town, id)
  const look = town.looks?.[id]
  const brings = (town.packs[id] ?? []).some(({ what }) => !isArm(what))
  if (look?.buyer) return { ...NO_INPUT, choice: sale ?? "leave" }
  // What there is no room for stays with them.
  if (look)
    return {
      ...NO_INPUT,
      choice: brings && state.step - look.since < 20 ? "all" : "leave",
    }
  const buyer = state.guests.find(
    (guest) =>
      findRoom(innWorld, guest.place) === lobby && isBuyer(town, guest),
  )
  if (sale && buyer)
    return (
      // Something else may have to be said or given first.
      pressesFor(state, id, () => true) ?? goesTo(state, id, buyer.place)
    )
  return brings && gapFor(town.chest, CHEST, "comb")
    ? (pressesFor(state, id, ({ kind }) => kind === "openChest") ??
        goesTo(state, id, {
          x: chest.x + chest.width / 2,
          y: chest.y - CONFIG.playerHalfSize - 1,
        }))
    : null
}

const atHome = (state: WholeState, id: string, i: number): FightingInput => {
  const player = state.players.find((each) => each.id === id)!
  const town = state.town!
  // Whoever asks for a room gets none by these, so they don't stay to hear it.
  const isAsked = state.guests.some(
    (guest) => guest.id === player.talk?.guest && guest.plan === "wait",
  )
  if (player.inBed !== undefined || (player.talk && !isAsked))
    return { ...NO_INPUT }
  const goOn = pressesFor(
    state,
    id,
    (act) =>
      act.kind === "goOn" || (act.kind === "event" && act.act.does === "goOn"),
  )
  if (goOn) return goOn
  const things = seesToThings(state, id)
  if (things) return things
  const talkTo = (who: string): FightingInput =>
    pressesFor(state, id, (act) => act.kind === "talk" && act.who === who) ??
    goesTo(state, id, placeOfTalker(state, who))
  const hearsOf = (who: string): FightingInput =>
    pressesFor(
      state,
      id,
      ({ kind, ...act }) => kind === "event" && "act" in act,
    ) ?? goesTo(state, id, placeOfTalker(state, who))
  const minute = minuteOf(state)
  if (minute >= DAY.evening) {
    // One trip a day, and then to bed
    const day = dayOf(timeOf(state, CONFIG), CONFIG)
    const back = town.news?.[id]?.at
    const wasOut =
      back !== undefined &&
      dayOf(timeOf({ ...state, step: back }, CONFIG), CONFIG) === day
    // Together with the other, who may be out already
    if (town.today?.day !== day || (state.yard && !wasOut))
      return goesTo(state, id, OUTSIDE)
    const { tap } = interactionsOf(innWorld, state, player, TOWN_CONFIG)
    return tap?.kind === "goToBed"
      ? { ...NO_INPUT, interactPressed: state.step % 8 === 0 }
      : goesTo(state, id, besideBeds(innWorld)[i])
  }
  const { teller, heard, bread } = town
  const fever = town.events?.fever
  if (i === 0) {
    if (teller !== undefined) return talkTo(teller)
    const isWaited =
      fever?.does === "lies" &&
      (fever.isUp ||
        (fever.given === undefined &&
          (hasAtHand(town, id, "medicine") || !fever.isTold)))
    if (isWaited) return hearsOf(fever.who)
  }
  const lives = residentsIn(town)
  const talker = lives.find(([who, { thanked }]) => {
    const { hears } = lineOf(RESIDENTS[who].tells)
    const isTold = hears !== undefined && heard.includes(hears)
    return minute > 6 * 60 && (!thanked.includes(id) || (i === 0 && !isTold))
  })
  if (talker) return talkTo(talker[0])
  if (bread && bread.wanted.length > 0 && i === 0) {
    if (town.carries.includes(id))
      return (
        pressesFor(state, id, ({ kind }) => kind === "giveBread") ??
        goesTo(state, id, placeOfTalker(state, bread.wanted[0].guest))
      )
    if (bread.loaves > 0)
      return (
        pressesFor(state, id, ({ kind }) => kind === "takeBread") ??
        goesTo(state, id, bakesAt(innWorld, TOWN_CONFIG))
      )
  }
  if (town.rests.includes(id)) return NO_INPUT
  if (minute < DAY.rests && minute > (lives.length > 0 ? 13 * 60 : 6 * 60 + 30))
    return (
      pressesFor(state, id, ({ kind }) => kind === "rest") ??
      goesTo(state, id, besideBeds(innWorld)[i])
    )
  return goesTo(state, id, insideFrontDoor(innWorld))
}
const OUTSIDE = innWorld.wayOut!

/* ---- A whole game ---- */

/** What these are about is whether the loop closes: how hard it is with one heart is in raidBots. */
const withPlenty = (state: WholeState, isQuiet?: true): WholeState => {
  const town = state.town!
  const { yard, night } = spared({ yard: state.yard!, night: town.night! })
  if (!isQuiet) return { ...state, yard, town: { ...town, night } }
  const { hunters: _, ...calm } = night
  void _
  return {
    ...{ ...state, yard: { ...yard, foes: {} } },
    town: { ...town, night: calm },
  }
}

export type NightLog = Readonly<{
  kind: string
  seconds: number
  brought: number
  /** Who was hurt how often. */
  hurt: number
  freed: boolean
  fetched: boolean
}>

export type Log = Readonly<{
  state: WholeState
  nights: readonly NightLog[]
  /** Which night each came home on who lives there now, counted from 1. */
  foundOn: Readonly<Partial<Record<RescuedId, number>>>
  money: number
  /** How long until they were out for the first time, in seconds. */
  untilOut: number | null
}>

/** With a room for whoever has none, as these do nothing for the inn that makes one ready. */
const housed = (state: WholeState): WholeState => {
  if (state.yard) return state
  return residentsIn(state.town!).reduce((now, [who]) => {
    if (roomOf(now, who) !== undefined) return now
    const isHeld = ({ id }: Guest) => heldIn(now.town!).includes(id)
    const room = Object.keys(innWorld.guestRooms).find(
      (each) =>
        !now.closedRooms.includes(each) &&
        !now.livedIn?.[each] &&
        !now.guests.some((guest) => guest.room === each && isHeld(guest)),
    )
    return room ? withRoomFor(emptied(now, room), who, room) : now
  }, state)
}

/** Plays on until so many nights have gone by, and the day after the last. */
export const playTown = (
  first: WholeState,
  styles: readonly Style[],
  nights: number,
  {
    most = 60_000,
    onStep,
    isNightOnly,
    isQuiet,
    isPlain,
  }: Readonly<{
    most?: number
    /** Is given each state, and what they did for it. */
    onStep?: (state: WholeState, inputs: FightingInputs) => void
    /** It ends as they come home from the last. */
    isNightOnly?: true
    /** Nobody hunts them. */
    isQuiet?: true
    /** Nothing is made easier, or changed besides what the rules do. */
    isPlain?: true
  }> = {},
): Log => {
  const ids = first.players.map(({ id }) => id)
  const isEased = isPlain === undefined
  let state = first.yard && isEased ? withPlenty(first, isQuiet) : first
  const seen: WholeState[] = []
  const logs: NightLog[] = []
  const left = new Map(ids.map((id) => [id, new Set<string>()]))
  const foundOn: Partial<Record<RescuedId, number>> = {}
  let untilOut: number | null = null
  let began = first.step
  let hurt = 0
  let brought = 0
  let freed = false
  let hadBag = false
  for (let i = 0; i < most; i += 1) {
    const isOut = state.yard !== undefined
    if (!isOut) seen.length = 0
    seen.push(state)
    if (seen.length > 9) seen.shift()
    const before = ({ late }: Style) => seen.at(-1 - late) ?? seen[0]
    const inputs: FightingInputs = Object.fromEntries(
      ids.map((id, at) => {
        const input = state.yard?.fighters[id]
          ? outThere(state, before(styles[at]), id, styles[at], left.get(id)!)
          : atHome(state, id, at)
        if (input.choice === "leave" && state.yard?.fighters[id])
          left.get(id)!.add(state.town!.night!.searches[id]?.spot)
        return [id, input]
      }),
    )
    const then = tick(innWorld, isEased ? housed(state) : state, inputs)
    const next =
      isEased && !isOut && then.yard ? withPlenty(then, isQuiet) : then
    onStep?.(next, inputs)
    if (!isOut && next.yard) {
      untilOut ??= i / 20
      ;[began, hurt, brought, freed] = [next.step, 0, 0, false]
      hadBag = next.town!.night!.bags.length > 0
      left.forEach((each) => each.clear())
    }
    if (isOut && next.yard) {
      for (const id of ids) {
        const [was, now] = [state, next].map(({ yard }) => yard!.fighters[id])
        if (was && now) hurt += Math.max(0, was.hearts - now.hearts)
      }
      freed ||= next.town!.night!.captive?.does === "follows"
    }
    // Whoever came home in this step
    const back = ids.filter(
      (id) => state.yard?.fighters[id] && !next.yard?.fighters[id],
    )
    for (const id of back)
      for (const each of next.town!.news![id].brought)
        brought += FOUND[each].worth / back.length
    if (isOut && !next.yard) {
      const { news } = next.town!
      const bags = state.town!.night!.bags.length
      logs.push({
        ...{
          kind: news![back[0]].kind,
          seconds: (state.step - began) / 20,
          hurt,
          freed,
        },
        brought,
        fetched: hadBag && bags === 0,
      })
      for (const [who] of residentsIn(next.town!)) foundOn[who] ??= logs.length
    }
    state = next
    const minute = minuteOf(state)
    const isOver = !state.yard && minute >= 18 * 60 && minute < DAY.evening
    if (logs.length >= nights && (isNightOnly || isOver)) break
  }
  return {
    ...{ state, nights: logs, foundOn, untilOut },
    money: moneyOf(state),
  }
}
