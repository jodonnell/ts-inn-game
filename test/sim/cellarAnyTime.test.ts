import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { stockOf } from "@/src/sim/junk"
import { isPowerOut } from "@/src/sim/power"
import { askedOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type Place } from "@/src/sim/world"
import { footOfStairs } from "./downCellar"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * Digging in the cellar goes on whatever else there is: a power cut, the sign out front
 * switched off, midnight, and a friend who drops out.
 */

const CELLAR = world.cellar!
const { opensOn } = CONFIG.cellar
const HOLDS = { ...NO_INPUT, interactHeld: true }
const PRESSES = { ...HOLDS, interactPressed: true }
const DOWN = { ...NO_INPUT, moveY: 1 } as const

/** Straight on from the foot of the stairs, until something is in the way. */
const beforeJunk = (() => {
  let state: GameState = {
    ...emptyInn(opensOn, 12 * HOUR),
    players: [{ id: "ann", place: footOfStairs }],
  }
  for (;;) {
    const next = tick(world, state, { ann: DOWN })
    if (next.players[0].place.y === state.players[0].place.y)
      return state.players[0].place
    state = next
  }
})()

const inn = (
  change: Partial<GameState> = {},
  places: readonly Place[] = [beforeJunk, beforeJunk],
): GameState => ({
  ...emptyInn(opensOn, 12 * HOUR),
  players: places.map((place, i) => ({ id: ["ann", "bob"][i], place })),
  ...change,
})
/** So many steps in which these hold E, having pressed it at first. */
const digs = (
  start: GameState,
  steps: number,
  inputs: (i: number) => Inputs = (i) => ({ ann: i === 0 ? PRESSES : HOLDS }),
) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, inputs(i))
  expect(stateOf(state, world)).toBe(state)
  return state
}
const LONG = Math.max(
  ...Object.values(CONFIG.cellar.junk).map(({ workSteps }) => workSteps),
)
const goneIn = ({ junk }: GameState) =>
  Object.keys(junk).filter((id) => junk[id] === "gone")

describe("digging", () => {
  it("goes on in a power cut, and with the sign out front off", () => {
    const { step } = inn()
    const power = { out: step, work: 0, byHand: true } as const
    const start = inn({ power, noVacancy: true })
    const dark = digs(start, LONG)
    expect(isPowerOut(dark)).toBe(true)
    expect(dark.noVacancy).toBe(true)
    expect(goneIn(dark)).toEqual(goneIn(digs(inn(), LONG)))
    expect(goneIn(dark)).toHaveLength(1)
  })

  it("goes on for who stays as the other drops out, and for both once they are back", () => {
    const whileBobIs = (bob: Inputs[string]) => (i: number) => ({
      ...{ ann: i === 0 ? PRESSES : HOLDS, bob },
    })
    const steps = 20
    const gone = digs(
      inn(),
      steps,
      whileBobIs({ ...NO_INPUT, away: "forGood" }),
    )
    const [[id, piece]] = Object.entries(gone.junk)
    expect(piece).toEqual({ work: steps })
    expect(gone.players[1]).toMatchObject({ away: true, place: beforeJunk })
    const back = digs(gone, steps, (i) => ({
      ...{ ann: HOLDS, bob: i === 0 ? PRESSES : HOLDS },
    }))
    expect(back.junk[id]).toEqual({ work: 3 * steps })
    expect(back.players[1].away).toBeUndefined()
  })
})

describe("midnight in the cellar", () => {
  const { falls } = CONFIG.bedtime
  const night = (): GameState => ({
    ...emptyInn(opensOn, falls.at - 1),
    players: ["ann", "bob"].map((id) => ({ id, place: beforeJunk })),
  })

  it("has who is still down there fall asleep, keep what is done, and get out in the morning", () => {
    let state = night()
    expect(stateOf(state, world)).toBe(state)
    for (let i = 0; minutesOf(state) < opensOn * DAY + falls.at + 1; i += 1)
      state = tick(world, state, {
        ann: i === 0 ? PRESSES : HOLDS,
        bob: i === 0 ? PRESSES : HOLDS,
      })
    expect(state.players.map(({ inBed }) => inBed)).toEqual([opensOn, opensOn])
    const { junk } = state
    expect(Object.keys(junk).length).toBeGreaterThan(0)
    expect(stateOf(state, world)).toBe(state)
    while (state.players.some(({ inBed }) => inBed !== undefined))
      state = tick(
        world,
        state,
        Object.fromEntries(
          state.players.map(({ id }) => {
            const choice = askedOf(world, state, id)?.choices.at(0) ?? null
            return [id, { ...NO_INPUT, choice }]
          }),
        ),
      )
    expect(state.junk).toEqual(junk)
    expect(stockOf(world, state, CONFIG).wood).toBeGreaterThanOrEqual(0)
    for (const { place } of state.players) {
      expect(roomAt(world, place)).toBe(CELLAR)
      expect(isStuckIn(world, state.doors, place, CONFIG, state.junk)).toBe(
        false,
      )
    }
    const up = tick(world, state, { ann: { ...NO_INPUT, moveY: -1 } })
    expect(up.players[0].place.y).toBeLessThan(state.players[0].place.y)
  })
})
