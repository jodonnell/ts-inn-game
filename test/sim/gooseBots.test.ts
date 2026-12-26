import { expect, it } from "vitest"
import { isGooseAbout, sendGoose } from "@/src/sim/goose"
import { randomFrom } from "@/src/shared/sim/random"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import {
  FITS,
  FLOOR,
  luresFrom,
  runs,
  SECOND,
  stands,
  walks,
  type Bot,
} from "./bots"
import { at, HOUR } from "./saturday"

/*
 * Whether the goose is fair: how four kinds of players fare against it, in the inn as it
 * is on the first afternoon, alone, each from a few places.
 */

const SEEDS = [1, 2, 3, 4, 5, 6]
const start = createGame(inn, { seed: 1, players: ["ann"] })
const AFTERNOON = at(start, 17.5 * HOUR)
const lures = luresFrom(AFTERNOON.step)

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
