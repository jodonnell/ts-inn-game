import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { dayReportOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { quietInn as inn } from "../quietInn"
import { at, DAY, fridayNight } from "./saturday"

const { cheatGives } = CONFIG
const CHEAT: PlayerInput = { ...NO_INPUT, cheats: true }

/** The first evening, with both of them up. */
const evening = at(fridayNight(inn, { players: ["ann", "bob"] }), DAY + 10)
/** The same with both in bed, and no page open: the night goes by many steps at a time. */
const night: GameState = {
  ...evening,
  players: evening.players.map((each) => ({ ...each, inBed: 0 })),
}

it.each([
  ["while they play", evening],
  ["in the night", night],
])("gives the inn money once for each step that has it, %s", (_, start) => {
  const once = tick(inn, start, { ann: CHEAT })
  const without = tick(inn, start, {})
  expect(moneyOf(once) - moneyOf(without)).toBe(cheatGives)
  expect(moneyOf(tick(inn, once, {}))).toBe(moneyOf(once))
  const both = tick(inn, start, { ann: CHEAT, bob: CHEAT })
  expect(moneyOf(both) - moneyOf(without)).toBe(2 * cheatGives)
})

it("gives nothing for who is away or doesn't play", () => {
  const next = tick(inn, evening, {
    ann: { ...CHEAT, away: "briefly" },
    eve: CHEAT,
  })
  expect(moneyOf(next)).toBe(moneyOf(evening))
})

it("doesn't count as earned on the day", () => {
  const next = tick(inn, evening, { ann: CHEAT })
  const without = tick(inn, evening, {})
  expect(dayReportOf(inn, next, 0, CONFIG)).toEqual(
    dayReportOf(inn, without, 0, CONFIG),
  )
})

it("can be there for what is bought in the same step", () => {
  const start: GameState = {
    ...evening,
    players: evening.players.map((each) => ({
      ...{ ...each, inBed: 0, page: "shop", reads: 0 },
    })),
  }
  const buys = { ...CHEAT, choice: "runningShoes" }
  const next = tick(inn, start, { ann: buys })
  expect(next.players[0].owns).toEqual(["runningShoes"])
})

it("can be saved after a great many", () => {
  let state = at(fridayNight(innWorld), DAY + 10)
  for (let i = 0; i < 1500; i += 1)
    state = tick(innWorld, state, { ann: CHEAT })
  expect(moneyOf(state)).toBeGreaterThanOrEqual(1500 * cheatGives)
  expect(stateOf(state, innWorld)).toBe(state)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})
