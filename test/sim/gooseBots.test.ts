import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isGooseAbout, isLooseGoose, sendGoose } from "@/src/sim/goose"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld as inn } from "@/src/sim/rooms"
import { distance, floorOf } from "@/src/sim/scurrying"
import { randomFrom } from "@/src/sim/random"
import { createGame, type GameState, type Goose } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { isInStreet, middleOf, type Place } from "@/src/sim/world"
import { at, HOUR } from "./saturday"

/*
 * Whether the goose is fair: how four kinds of players fare against it, in the inn as it
 * is on the first afternoon, alone, each from a few places.
 */

const { stepsPerSecond: SECOND, unitsPerTile: TILE } = CONFIG
const FLOOR = floorOf(inn, CONFIG)
const DOOR = frontDoorOf(inn)!
const STREET = inn.rooms[DOOR.to.room]
/** A step to the side of it, in reach of the door from outside. */
const OUTSIDE = STREET.markers[DOOR.to.marker]
const INSIDE = insideFrontDoor(inn)!
const SEEDS = [1, 2, 3, 4, 5, 6]

type Bot = (state: GameState, seed: number) => PlayerInput
const sideOf = (from: number, to: number) =>
  (Math.abs(to - from) < TILE / 5 ? 0 : Math.sign(to - from)) as -1 | 0 | 1
const straight = (from: Place, to: Place): PlayerInput => ({
  ...NO_INPUT,
  moveX: sideOf(from.x, to.x),
  moveY: sideOf(from.y, to.y),
})
/** Where a person fits, who is wider than a goose: by the number of each cell. */
const OPEN = Object.fromEntries(
  Object.values(inn.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true] as const),
  ),
)
const FITS = FLOOR.cells.map(({ at }) => !isStuckIn(inn, OPEN, at, CONFIG))
/** How many cells every other is from a place, and where one comes from to it. */
const waysFrom = (doors: GameState["doors"], place: Place) => {
  const start = FLOOR.cellAt(place)
  const from = new Map([[start, start]])
  const far = new Map([[start, 0]])
  const next = [start]
  for (const cell of next)
    for (const { to } of FLOOR.beside[cell]) {
      const { door } = FLOOR.cells[to]
      if (from.has(to) || !FITS[to] || (door && !doors[door])) continue
      from.set(to, cell)
      far.set(to, far.get(cell)! + 1)
      next.push(to)
    }
  return { from, far, cells: next }
}
/** One step along the way to a cell. */
const stepTo = (
  place: Place,
  { from }: ReturnType<typeof waysFrom>,
  end: number,
): PlayerInput => {
  if (!from.has(end)) return NO_INPUT
  const way = [end]
  while (from.get(way[0]) !== way[0]) way.unshift(from.get(way[0])!)
  const next = way.slice(1).find((cell) => {
    const { moveX, moveY } = straight(place, FLOOR.cells[cell].at)
    return moveX !== 0 || moveY !== 0
  })
  return next === undefined ? NO_INPUT : straight(place, FLOOR.cells[next].at)
}
/** The same to a place, through open doors only. */
const goTo = (state: GameState, to: Place): PlayerInput => {
  const { place } = state.players[0]
  return stepTo(place, waysFrom(state.doors, place), FLOOR.cellAt(to))
}
/** To wherever is far from it, of what one sees at a glance, and not past it. */
const away = (state: GameState): PlayerInput => {
  const { goose, players } = state
  const { place } = players[0]
  if (!isLooseGoose(goose)) return NO_INPUT
  const ways = waysFrom(state.doors, place)
  const its = waysFrom(state.doors, goose.place)
  const worth = (cell: number) =>
    (its.far.get(cell) ?? 99) - ways.far.get(cell)!
  const [best] = ways.cells
    .filter((cell) => ways.far.get(cell)! <= 24)
    .toSorted(
      (one, other) =>
        worth(other) - worth(one) || ways.far.get(other)! - ways.far.get(one)!,
    )
  // Of those that it gets to later than they do, the one furthest from it
  const safe = ways.cells
    .filter(
      (cell) => ways.far.get(cell)! <= 24 && worth(cell) >= worth(best) - 3,
    )
    .toSorted(
      (one, other) => (its.far.get(other) ?? 99) - (its.far.get(one) ?? 99),
    )
  return stepTo(place, ways, safe[0])
}
const isNear = ({ goose, players }: GameState, tiles: number) =>
  isLooseGoose(goose) && distance(goose.place, players[0].place) < tiles * TILE

const stands: Bot = () => NO_INPUT
const walks: Bot = (state) => (isNear(state, 7) ? away(state) : NO_INPUT)
/** Out of the way of a goose that is about to charge along it, or on from it. */
const aside = (state: GameState, goose: Goose): PlayerInput => {
  const { place } = state.players[0]
  const ways = waysFrom(state.doors, place)
  const to = goose.to ?? place
  const [x, y] = [to.x - goose.place.x, to.y - goose.place.y]
  const long = Math.max(1, Math.sqrt(x * x + y * y))
  const worth = (cell: number) => {
    const { at } = FLOOR.cells[cell]
    const across = (at.x - goose.place.x) * y - (at.y - goose.place.y) * x
    return Math.abs(across / long) + 0.5 * distance(at, goose.place)
  }
  const [best] = ways.cells
    .filter((cell) => ways.far.get(cell)! <= 8)
    .toSorted((one, other) => worth(other) - worth(one))
  return { ...stepTo(place, ways, best), runs: true }
}
/** They walk too, and run for it as soon as it hisses, as who has been bitten does. */
const runs: Bot = (state) => {
  if (!isNear(state, 7)) return NO_INPUT
  const { goose } = state
  const isWarned =
    isLooseGoose(goose) && ["hisses", "charges"].includes(goose.does)
  return isWarned ? aside(state, goose as Goose) : away(state)
}
/**
 * Somebody new, who takes a few seconds to understand, then goes out by the front door
 * with it behind them, and shuts that from the street once it is out too, or runs on
 * down the street.
 */
const lures: Bot = (state, seed) => {
  const { goose, players, step, doors } = state
  const [{ place }] = players
  if (!isLooseGoose(goose)) return NO_INPUT
  const thinks = (6 + (seed % 5)) * SECOND
  if (step < BEGINS + thinks) return runs(state, seed)
  const isOut = isInStreet(inn, place)
  if (!isOut) {
    if (!doors[DOOR.id]) {
      const to = goTo(state, INSIDE)
      return distance(place, INSIDE) < TILE
        ? { ...to, interactPressed: step % 10 === 0 }
        : to
    }
    // It has to come along.
    if (!isNear(state, 9)) return NO_INPUT
    return {
      ...goTo(state, OUTSIDE),
      ...(isNear(state, 4.5) && { runs: true }),
    }
  }
  if (
    isInStreet(inn, goose.place) &&
    distance(place, middleOf(DOOR.doorway!)) < 1.6 * TILE
  )
    return { ...NO_INPUT, interactPressed: step % 4 === 0 }
  return { ...goTo(state, inn.wayOut!), runs: true }
}

const start = createGame(inn, { seed: 1, players: ["ann"] })
const AFTERNOON = at(start, 17.5 * HOUR)
const BEGINS = AFTERNOON.step

/** Bites in the first minute, and after how many seconds it was gone. */
const play = (bot: Bot, seed: number, seconds: number) => {
  const draw = randomFrom(seed * 7919)
  const { lobby, hallway } = inn.rooms
  const cells = FLOOR.cells.filter(
    ({ room }, cell) =>
      FITS[cell] && inn.rooms[room] === (seed % 3 === 0 ? hallway : lobby),
  )
  const place = cells[Math.floor(draw() * cells.length)].at
  const game = createGame(inn, { seed, players: ["ann"] })
  const quiet = {
    ...at(game, 17.5 * HOUR),
    players: [{ id: "ann", place }],
    // As they would be on such an afternoon, for the way to the hallway to be open
    doors: Object.fromEntries(
      Object.keys(game.doors).map((id) => [id, id.includes("lobby")]),
    ),
  }
  let state: GameState = sendGoose(inn, quiet)
  let [bites, isBitten] = [0, false]
  for (let step = 0; step < seconds * SECOND; step += 1) {
    if (!isGooseAbout(state)) return { bites, gone: step / SECOND }
    state = tick(inn, state, { ann: bot(state, seed) })
    const now = state.players[0].bitten !== undefined
    if (now && !isBitten) bites += 1
    isBitten = now
  }
  return { bites, gone: null }
}
const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / all.length
const median = (all: readonly number[]) =>
  all.toSorted((one, other) => one - other)[Math.floor(all.length / 2)]

it("is fair: standing still is bad, running helps, and it can be led out", () => {
  const bitesOf = (bot: Bot) =>
    mean(SEEDS.map((seed) => play(bot, seed, 60).bites))
  const [still, walking, running] = [stands, walks, runs].map(bitesOf)
  const led = SEEDS.map((seed) => play(lures, seed, 120))
  const times = led.map(({ gone }) => gone ?? Infinity)
  expect(still).toBeGreaterThan(4)
  expect(running).toBeLessThan(still / 2)
  expect(running).toBeLessThan(walking)
  expect(median(times)).toBeGreaterThan(10)
  expect(median(times)).toBeLessThan(60)
}, 120_000)
