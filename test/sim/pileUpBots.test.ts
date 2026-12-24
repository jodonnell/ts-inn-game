import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isLooseGoose } from "@/src/sim/goose"
import { isLoose } from "@/src/sim/mice"
import { isWater } from "@/src/sim/pileUp"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { copes, stands, type Bot } from "./bots"
import { minutesOf } from "./saturday"

/*
 * How much of the pile-up of the first afternoon one player gets done, in games in which
 * nobody has done anything all day.
 */

const { pileUp: FROM, mouseAfter } = CONFIG.firstDay
const isLeft = {
  goose: ({ goose }) => isLooseGoose(goose),
  toilet: ({ guests }) => guests.some(({ wants }) => wants?.what === "toilet"),
  water: ({ mud }) => mud.some(isWater),
  mouse: ({ mice }) => Object.values(mice).some(isLoose),
} satisfies Record<string, (state: GameState) => boolean>
type Part = keyof typeof isLeft
const PARTS = Object.keys(isLeft) as Part[]

/** The state as it begins, with ann at the desk. */
const beginning = (seed: number): GameState => {
  let state = createGame(inn, { seed, players: ["ann"] })
  while (minutesOf(state) < FROM - 1) state = tick(inn, state, {})
  return { ...state, players: [{ id: "ann", place: inn.desk }] }
}
/** At which minute of the day each part was over for good, if it was by then. */
const play = (bot: Bot, seed: number, until: number) => {
  let state = beginning(seed)
  const over: Partial<Record<Part, number>> = {}
  while (minutesOf(state) < until) {
    state = tick(inn, state, { ann: bot(state, seed) })
    const { pileUp } = state
    if (pileUp === undefined || state.step < pileUp + mouseAfter) continue
    for (const part of PARTS) {
      if (isLeft[part](state)) delete over[part]
      else over[part] ??= minutesOf(state)
    }
  }
  return over
}

it("can all be seen to by one who is quick, and not by one who does nothing", () => {
  const { leavesAt } = CONFIG.goose
  const all = [1, 2, 3, 4].map((seed) => play(copes, seed, leavesAt))
  const done = all.filter((over) => PARTS.every((part) => part in over))
  expect(done.length).toBeGreaterThanOrEqual(3)
  const idle = play(stands, 1, leavesAt)
  expect(idle.goose).toBeUndefined()
  expect(idle.toilet).toBeUndefined()
  expect(idle.water).toBeUndefined()
}, 120_000)
