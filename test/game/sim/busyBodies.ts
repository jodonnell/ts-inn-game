import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { inCells, partingOf } from "@/src/outside/town/sim/chest"
import { whatIn } from "@/src/outside/town/sim/packing"
import { OWN_PACK } from "@/src/outside/town/sim/searching"
import { offersOf } from "@/src/game/sim/bench"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { SKIP_OPENING } from "@/src/game/sim/opening"
import { chestIn } from "@/src/game/sim/storeroom"
import type { WholeState } from "@/src/game/sim/state"
import { NO_INPUT, type Away } from "@/src/shared/sim/input"
import { DAY } from "@/src/outside/town/sim/hours"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { besideBeds } from "@/src/game/sim/places"
import { worldOf } from "@/src/sim/wings"
import { middleOf } from "@/src/sim/world"
import type { Place } from "@/src/sim/world"
import { CAREFUL, CLUMSY, outThere } from "./bots"
import { minuteOf } from "./days"
import { FLOOR, OPEN, stepTo, waysFrom } from "../../sim/bots"

/*
 * Players who do whatever comes up, by chance: they walk to somebody or to some place, press
 * and hold what they find there, say one thing or another, buy whatever there is money for, and
 * go out at night. They play no good game, but get into all that a game can get into.
 */

/** From 0 to just below 1, the same each time for a seed. */
export const chances = (seed: number) => {
  let at = seed >>> 0
  return () => {
    at = (at + 0x6d2b79f5) >>> 0
    let t = Math.imul(at ^ (at >>> 15), 1 | at)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

type Mind = {
  goal: number
  /** Until when they are on their way there, */
  until: number
  /** and how long they hold what they do now, or keep from pressing. */
  holds: number
  waits: number
  away?: Away
  back: number
  left: Set<string>
  wasOut: boolean
}

const known = new Map<number, ReturnType<typeof waysFrom>>()
const waysOf = (place: Place) => {
  const cell = FLOOR.cellAt(place)
  const ways = known.get(cell) ?? waysFrom(OPEN, place)
  known.set(cell, ways)
  return ways
}

const near = new Map<string, number>()
/** The nearest cell that one gets to, and that a person fits into. */
const cellBy = (to: Place): number => {
  const spot = `${to.x} ${to.y}`
  const farOff = (cell: number) => farBetween(FLOOR.cells[cell].at, to)
  const cell =
    near.get(spot) ??
    waysOf(innWorld.desk).cells.reduce((best, each) =>
      farOff(each) < farOff(best) ? each : best,
    )
  if (near.size < 5000) near.set(spot, cell)
  return cell
}

/** What there is to work on, and to stand at. */
const FIXTURES = Object.values(innWorld.rooms).flatMap(({ fixtures }) =>
  fixtures.map((each) => middleOf(each)),
)
const FURNITURE = Object.values(innWorld.rooms).flatMap(({ furniture }) =>
  furniture.map((each) => middleOf(each)),
)
const CHEST = middleOf(chestIn(innWorld)!)
const MARKERS = Object.values(innWorld.rooms).flatMap(({ markers }) =>
  Object.values(markers),
)
const PLACES = {
  deskOnly: [
    innWorld.desk,
    ...Object.values(innWorld.guestRooms).map(({ keySlot }) =>
      middleOf(keySlot),
    ),
  ],
}

const SIDES = ["up", "down", "left", "right"] as const

/** Gives what each does in each step of one game, which it has to be asked for in order. */
export const busyBodies = (
  seed: number,
  {
    cheats = false,
    leaves = false,
  }: Readonly<{
    /** They have money from nowhere at times. */
    cheats?: boolean
    /** They are away at times. */
    leaves?: boolean
  }> = {},
) => {
  const draw = chances(seed)
  const isIn = (many: number) => draw() * many < 1
  const pick = <T>(all: readonly T[]): T => all[Math.floor(draw() * all.length)]
  const upTo = (many: number) => Math.floor(draw() * many)
  const minds = new Map<string, Mind>()
  const seen: WholeState[] = []

  const goalFor = (state: WholeState, id: string): number => {
    const minute = minuteOf(state)
    const goesOut =
      state.town &&
      minute >= DAY.opens &&
      minute < DAY.closes &&
      isIn(minute >= DAY.evening ? 3 : 12)
    if (goesOut) return cellBy(innWorld.wayOut!)
    if (minute >= DAY.evening && isIn(2))
      return cellBy(
        besideBeds(innWorld)[state.players.findIndex((p) => p.id === id)],
      )
    const { deskOnly } = PLACES
    const asks = state.guests.filter(
      ({ room, wants, wrong }) => room === null || wants || wrong,
    )
    const where = pick([
      () => asks.map(({ place }) => place),
      () => state.guests.map(({ place }) => place),
      () => Object.values(state.town?.residents ?? {}).map((one) => one!.place),
      () => state.mud.map(({ x, y }) => ({ ...state.players[0].place, x, y })),
      () => deskOnly,
      () => deskOnly,
      () => FIXTURES,
      () => FIXTURES,
      () => FURNITURE,
      () => (state.town ? [CHEST] : FURNITURE),
      () => MARKERS,
    ])()
    return where.length > 0 ? cellBy(pick(where)) : upTo(FLOOR.cells.length)
  }

  const atCells = () => `${upTo(8)} ${upTo(6)}${isIn(2) ? " turned" : ""}`
  /** Something done with a backpack or the chest, which may well not go. */
  const choiceAt = (state: WholeState, id: string): string => {
    const { chest, packs } = state.town!
    const pack = state.yard?.fighters[id]
      ? (state.town!.night?.packs[id] ?? [])
      : (packs[id] ?? [])
    const there = isIn(2) ? " there" : ""
    const cells = inCells(chest)
    const full = cells.flatMap((what, i) => (what ? [i] : []))
    const own = whatIn(pack)
    const from = there ? (full.length ? pick(full) : 0) : upTo(6)
    return pick([
      () => "leave",
      () => "all",
      () => `take ${full.length ? pick(full) : upTo(4)}`,
      () => `take ${upTo(6)} ${atCells()}`,
      () => `drop ${upTo(6)}`,
      () => `drop ${upTo(6)} ${atCells()}`,
      () => `move ${from} ${atCells()}${there}`,
      () => `turn ${from}${there}`,
      () => `shove ${from} ${pick(SIDES)}${there}`,
      () =>
        own.length > 0
          ? ((i) => partingOf(isIn(2) ? "sell" : "trash", own[i], i, false))(
              upTo(own.length),
            )
          : "leave",
      () =>
        full.length > 0
          ? ((i) => partingOf(isIn(4) ? "trash" : "sell", cells[i]!, i, true))(
              pick(full),
            )
          : "leave",
    ])()
  }

  const inside = (state: WholeState, id: string, mind: Mind): FightingInput => {
    const player = state.players.find((each) => each.id === id)!
    const config = state.town ? TOWN_CONFIG : CONFIG
    if (state.town?.opening && isIn(200))
      return { ...NO_INPUT, choice: SKIP_OPENING }
    const world = worldOf(innWorld, state)
    const look = state.town?.looks?.[id]
    if (look?.maker) {
      const made = offersOf(world, state, id, config, look.maker)
      return isIn(12)
        ? {
            ...NO_INPUT,
            choice: pick(["leave", ...made.map(({ choice }) => choice)]),
          }
        : NO_INPUT
    }
    if (look)
      return isIn(12) ? { ...NO_INPUT, choice: choiceAt(state, id) } : NO_INPUT
    if (player.talk || player.reads !== undefined || player.page) {
      const asked = askedOf(world, state, id, config)
      if (isIn(400)) return { ...NO_INPUT, moveX: 1, moveY: 1 }
      if (!isIn(15)) return NO_INPUT
      if (!asked || asked.choices.length === 0)
        return { ...NO_INPUT, interactPressed: true }
      const [closes, ...others] = asked.choices
      return {
        ...NO_INPUT,
        choice: isIn(8)
          ? "rightWithYou"
          : asked.leaves && others.length > 0 && !isIn(3)
            ? pick(others)
            : asked.leaves
              ? closes
              : pick(asked.choices),
      }
    }
    if (mind.holds > 0) {
      mind.holds -= 1
      return { ...NO_INPUT, interactHeld: true }
    }
    const canPress = state.step >= mind.waits
    if (canPress) {
      const { tap, hold } = interactionsOf(world, state, player, config)
      const isDoor = tap?.kind === "door"
      if (hold && isIn(6)) {
        mind.holds = 20 + upTo(260)
        mind.waits = state.step + mind.holds + 20
        return { ...NO_INPUT, interactPressed: true, interactHeld: true }
      }
      if (isDoor && !state.doors[tap.door]) {
        mind.waits = state.step + 8
        return { ...NO_INPUT, interactPressed: true }
      }
      if (isIn(isDoor ? 80 : 10)) {
        mind.waits = state.step + 4 + upTo(60)
        // Also where the inn has nothing to be pressed, as the town may
        if (isIn(4)) mind.holds = 20 + upTo(200)
        return { ...NO_INPUT, interactPressed: true, interactHeld: isIn(2) }
      }
    }
    if (player.inBed !== undefined) return NO_INPUT
    if (state.step >= mind.until) {
      mind.goal = goalFor(state, id)
      mind.until = state.step + 60 + upTo(500)
    }
    const go = stepTo(player.place, waysOf(player.place), mind.goal, 260)
    return {
      ...{ ...go, ...(isIn(2) && { runs: true as const }) },
      ...(cheats && isIn(2000) && { cheats: true as const }),
    }
  }

  const outside = (
    state: WholeState,
    id: string,
    i: number,
    mind: Mind,
  ): FightingInput => {
    const night = state.town!.night!
    const own = state.yard!.fighters[id]
    if (night.searches[id] && (night.searches[id].spot === OWN_PACK || isIn(3)))
      return { ...NO_INPUT, choice: isIn(12) ? choiceAt(state, id) : null }
    if (isIn(900)) return { ...NO_INPUT, choice: OWN_PACK }
    if (mind.holds > 0) {
      mind.holds -= 1
      return { ...NO_INPUT, interactHeld: true }
    }
    if (isIn(500)) {
      mind.holds = upTo(120)
      return { ...NO_INPUT, interactPressed: true, interactHeld: true }
    }
    const input = outThere(
      ...([state, seen[Math.max(0, seen.length - 6)]] as const),
      ...([id, i === 0 ? CAREFUL : CLUMSY, mind.left] as const),
    )
    if (input.choice === "leave" && night.searches[id])
      mind.left.add(night.searches[id].spot)
    if (!isIn(40)) return input
    const fight = input.fight ?? { aim: upTo(TURN) }
    const does = pick([
      { draws: pick([1, 2, 3] as const) },
      ...[{ turns: 1 as const }, { swaps: true as const }],
      ...[{ binds: true as const }, { rolls: true as const }],
      { reloads: true as const },
      ...(roundsOf(own).cartridges > 0 ? [{ fires: true as const }] : []),
    ])
    return { ...input, fight: { ...fight, ...does } }
  }

  return (state: WholeState): Readonly<Record<string, FightingInput>> => {
    if (!state.yard) seen.length = 0
    seen.push(state)
    if (seen.length > 9) seen.shift()
    return Object.fromEntries(
      state.players.map(({ id }, i) => {
        const mind = minds.get(id) ?? {
          ...{ goal: 0, until: 0, holds: 0, waits: 0, back: 0 },
          ...{ left: new Set<string>(), wasOut: false },
        }
        minds.set(id, mind)
        // The steps begin anew at times.
        mind.waits = Math.min(mind.waits, state.step + 400)
        mind.until = Math.min(mind.until, state.step + 600)
        if (leaves && i > 0 && isIn(mind.away ? 900 : 9000))
          mind.away = mind.away ? undefined : pick(["briefly", "forGood"])
        if (mind.away) return [id, { ...NO_INPUT, away: mind.away }]
        const isOut = state.yard?.fighters[id] !== undefined && !!state.town
        if (isOut !== mind.wasOut) {
          mind.holds = 0
          mind.left.clear()
          mind.wasOut = isOut
        }
        return [
          id,
          isOut ? outside(state, id, i, mind) : inside(state, id, mind),
        ]
      }),
    )
  }
}
