import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { cutPower, isPowerOut } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { findRoom, type Place, type Rect } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { holdAt, innWith, run, spotsIn, workAt } from "./chores"
import { at, HOUR } from "./saturday"

const { workSteps } = CONFIG.power
const box = world.fuseBox!
const room = findRoom(world, {
  x: box.x + box.width / 2,
  y: box.y + box.height + CONFIG.playerHalfSize,
})!
const inFrontOf = ({ x, y, width, height }: Rect): Place => ({
  x: x + width / 2,
  y: y + height + CONFIG.playerHalfSize + 1,
})
const BY_BOX = inFrontOf(box)
const AWAY = world.rooms["manager-room"].markers.entrance
const inn = (
  places: Record<string, Place> = { ann: BY_BOX },
  change: Partial<GameState> = {},
) => innWith(places, { ...dusted(world), ...change })
/** The same inn a while after the power has gone out. */
const dark = (...args: Parameters<typeof inn>) =>
  run(cutPower(inn(...args)), CONFIG.stepsPerSecond, () => ({}))

describe("the power", () => {
  it("is on until it is cut, and stays out however long nobody sees to it", () => {
    const lit = inn({ ann: AWAY })
    expect(isPowerOut(lit)).toBe(false)
    expect(isPowerOut(run(lit, 5, () => ({})))).toBe(false)
    const out = cutPower(lit)
    expect(isPowerOut(out)).toBe(true)
    expect(isPowerOut(run(at(out, 15 * HOUR), 5, () => ({})))).toBe(true)
  })

  it("isn't cut again while it is out", () => {
    const out = workAt(dark(), ["ann"], 5)
    expect(cutPower(out)).toBe(out)
  })

  it("is back once somebody has held E at the fuse box for long enough", () => {
    const from = dark()
    expect(holdAt(from)).toMatchObject({ type: "fuses" })
    expect(isPowerOut(workAt(from, ["ann"], workSteps - 1))).toBe(true)
    const after = workAt(from, ["ann"], workSteps)
    expect(isPowerOut(after)).toBe(false)
    expect(holdAt(after)).toBeNull()
  })

  it("is back in half the time with two at it, and nothing is kept of what is left", () => {
    const both = dark({ ann: BY_BOX, bob: BY_BOX })
    const steps = Math.ceil(workSteps / 2)
    expect(isPowerOut(workAt(both, ["ann", "bob"], steps - 1))).toBe(true)
    expect(isPowerOut(workAt(both, ["ann", "bob"], steps))).toBe(false)
    const begun = workAt(dark(), ["ann"], 5)
    expect(holdAt(begun)?.work).toBe(5)
    expect(holdAt(run(begun, 5, () => ({})))?.work).toBe(0)
  })

  it("is back in half the time with labels in the fuse box, for whoever finds it", () => {
    const steps = workSteps / 2
    const places = { ann: BY_BOX, bob: BY_BOX }
    const labelled = dark(places, { innOwns: ["fuseLabels"] })
    for (const id of ["ann", "bob"]) {
      expect(isPowerOut(workAt(labelled, [id], steps - 1))).toBe(true)
      expect(isPowerOut(workAt(labelled, [id], steps))).toBe(false)
    }
    // Two who read them are quicker still.
    const both = Math.ceil(steps / 2)
    expect(isPowerOut(workAt(labelled, ["ann", "bob"], both - 1))).toBe(true)
    expect(isPowerOut(workAt(labelled, ["ann", "bob"], both))).toBe(false)
  })

  it("can go out again after that", () => {
    const back = workAt(dark(), ["ann"], workSteps)
    const again = cutPower(back)
    expect(isPowerOut(again)).toBe(true)
    expect(isPowerOut(workAt(again, ["ann"], workSteps))).toBe(false)
  })

  it("is the same in a save, on, out, half seen to and back", () => {
    const from = dark()
    for (const state of [
      inn(),
      from,
      workAt(from, ["ann"], 5),
      workAt(from, ["ann"], workSteps),
    ]) {
      const read = readSave(writeSave(state), (data) => stateOf(data, world))
      expect(read.ok && read.state.power).toEqual(state.power)
    }
  })

  it("can't have gone out or come back later than now, nor be done with the work left", () => {
    const state = dark()
    const read = (power: unknown) => stateOf({ ...state, power }, world)
    const { step } = state
    expect(read({ out: step, work: 0 })).not.toBeNull()
    expect(read({ back: step })).not.toBeNull()
    for (const power of [
      undefined,
      true,
      { out: step + 1, work: 0 },
      { out: step, work: workSteps },
      { out: step },
      { back: step + 1 },
      { back: step, work: 1 },
    ])
      expect(read(power), JSON.stringify(power)).toBeNull()
  })
})

describe("the fuse box", () => {
  it("is on a wall away from the front desk, with nothing to do at it while the power is on", () => {
    expect(room).not.toBe(findRoom(world, world.desk))
    expect(holdAt(inn())).toBeNull()
  })

  it("never has a tap in its way, nor is it in the way of one", () => {
    const from = dark()
    const near = spotsIn(room).filter(
      (place) => holdAt({ ...from, players: [{ id: "ann", place }] }) !== null,
    )
    expect(near.length).toBeGreaterThan(0)
    for (const place of near) {
      const state = { ...from, players: [{ id: "ann", place }] }
      const { tap, hold } = interactionsOf(
        ...([world, state, state.players[0], CONFIG] as const),
      )
      expect(hold?.type).toBe("fuses")
      expect(tap).toBeNull()
    }
  })
})
