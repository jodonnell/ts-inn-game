import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { isRunning } from "@/src/sim/laundry"
import { cutPower, isPowerOut } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { innWith, NOW, run, workAt } from "./chores"
import { minutesOf } from "./saturday"

/*
 * What goes on while the power is out: see outage.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const { workSteps } = CONFIG.power
const box = world.fuseBox!
const BY_BOX: Place = {
  x: middleOf(box).x,
  y: box.y + box.height + CONFIG.playerHalfSize + 1,
}

const inn = (change: Partial<GameState> = {}) =>
  innWith({ ann: BY_BOX }, { ...dusted(world), guests: [], ...change })
const wait = (state: GameState, steps: number) => {
  const states = [state]
  for (let i = 0; i < steps; i += 1)
    states.push(run(states.at(-1)!, 1, () => ({})))
  return states
}
describe("the washer and the dryer", () => {
  const LEFT = 20
  const load = (until: number) => ({ sheets: 1, towels: 1, until })
  const washing = () => {
    const state = inn()
    const until = Math.floor(minutesOf(state)) + LEFT
    return {
      ...state,
      laundry: { ...state.laundry, washer: load(until), dryer: load(NOW - 5) },
    }
  }
  const minutes = (count: number) =>
    Math.ceil((count * CONFIG.stepsPerDay) / (24 * 60))
  const isOn = (state: GameState) => isRunning(state, "washer", CONFIG)

  it("stand still while the power is out, and go on for as long as was left", () => {
    const from = washing()
    expect(isOn(from)).toBe(true)
    expect(isOn(wait(from, minutes(LEFT + 1)).at(-1)!)).toBe(false)
    const dark = wait(cutPower(from), minutes(5 * LEFT)).at(-1)!
    expect(isOn(dark)).toBe(true)
    const back = workAt(dark, ["ann"], workSteps)
    expect(isPowerOut(back)).toBe(false)
    expect(isOn(wait(back, minutes(LEFT - 2)).at(-1)!)).toBe(true)
    expect(isOn(wait(back, minutes(LEFT + 1)).at(-1)!)).toBe(false)
    expect(stateOf(back, world)).not.toBeNull()
  })

  it("give back what was done before, and wash what is put in only later", () => {
    const dryer = world.rooms["supply-closet"].furniture.find(
      ({ kind }) => kind === "dryer",
    )!
    const place = {
      x: middleOf(dryer).x,
      y: dryer.y + dryer.height + CONFIG.playerHalfSize + 1,
    }
    const dark = wait(cutPower(washing()), SECOND).at(-1)!
    const there: GameState = { ...dark, players: [{ id: "ann", place }] }
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap
    expect(tapOf(there)).toMatchObject({ kind: "takeDry" })
    const wet: GameState = {
      ...there,
      laundry: { ...there.laundry, dryer: null },
      linen: { "linen-1": { kind: "carried", by: "ann", is: "wet" } },
    }
    expect(tapOf(wet)).toMatchObject({ kind: "dryLinen" })
    const put = run(workAt(wet, ["ann"], 1), 1, () => ({}))
    expect(put.laundry.dryer).not.toBeNull()
    const later = wait(put, minutes(2 * CONFIG.linen.dries)).at(-1)!
    expect(isRunning(later, "dryer", CONFIG)).toBe(true)
    expect(stateOf(later, world)).not.toBeNull()
  })
})
