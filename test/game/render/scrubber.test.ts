import type { Object3D } from "three"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createScrubberView } from "@/src/game/render/scrubber"
import { FILTER } from "@/src/game/sim/events/numbers"
import { TANK } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { BATTERY } from "@/src/game/sim/scrubber"
import { QUARTERS } from "@/src/game/sim/scrubberPace"
import { after, begun, withAt, withTown } from "../sim/days"
import { withSteps } from "../sim/scrubbers"

/* What the scrubber in the lean-to shows: that it runs, and what the air is like. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createScrubberView]] as const),
  )
})
afterAll(() => inn.dispose())

const place = placeOf(innWorld.rooms, { room: "lean-to", marker: "entrance" })
const beside = (tank: number, air?: number): WholeState =>
  withAt(withTown(begun(), { tank, ...(air !== undefined && { air }) }), place)
const show = (state: WholeState) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Object3D[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith("scrubber")) all.push(each)
  })
  return all
}
const fanIn = (state: WholeState) =>
  show(state).find(({ name }) => name === "scrubber's fan")!.rotation.z
const namesIn = (state: WholeState) => show(state).map(({ name }) => name)

describe("the scrubber", () => {
  it("has a fan that turns, and stands still without power", () => {
    const on = beside(TANK.can)
    expect(fanIn(after(on, 3))).not.toBe(fanIn(on))
    const off = after(beside(0), 1)
    expect(fanIn(after(off, 3))).toBe(fanIn(off))
  })

  it("has a lamp for what the air is like, which is off without power", () => {
    const [good, bad] = ["scrubber's lamp, good", "scrubber's lamp, bad"]
    expect(namesIn(beside(TANK.can))).toContain(good)
    expect(namesIn(beside(TANK.can))).not.toContain(bad)
    expect(namesIn(beside(TANK.can, 1))).toContain(bad)
    expect(namesIn(beside(TANK.can, 1))).not.toContain(good)
    const off = namesIn(after(beside(0), 1))
    expect(off).not.toContain(good)
    expect(off).not.toContain(bad)
  })

  it("has one thing more to it after each step, and keeps those before", () => {
    const more = ["filter", "battery", "seal"].map(
      (each) => `scrubber's ${each}`,
    )
    for (let many = 0; many <= more.length; many += 1) {
      const names = namesIn(withSteps(beside(TANK.can), many))
      expect(more.filter((each) => names.includes(each))).toEqual(
        more.slice(0, many),
      )
    }
  })

  it("shows by its lamps how much its battery has left, also without power", () => {
    const lampsIn = (battery: number, tank = 0, many = 2) =>
      namesIn(
        after(withSteps(withTown(beside(tank), { battery }), many), 1),
      ).filter((name) => name.startsWith("scrubber's battery, lamp")).length
    const quarter = BATTERY.runs / QUARTERS
    for (let many = 1; many <= QUARTERS; many += 1)
      expect(lampsIn(many * quarter - 5)).toBe(many)
    expect(lampsIn(0)).toBe(0)
    expect(lampsIn(2 * quarter - 5, TANK.can)).toBe(2)
    expect(lampsIn(0, TANK.can, 3)).toBe(1)
  })

  it("has its fan turn on while its battery lasts, and more slowly the less that has", () => {
    const turned = (battery: number) => {
      const off = withSteps(withTown(beside(0), { battery }), 2)
      const one = after(off, 1)
      return Math.abs(fanIn(after(one, 1)) - fanIn(one))
    }
    const [full, low] = [turned(BATTERY.runs - 5), turned(20)]
    expect(low).toBeGreaterThan(0)
    expect(full).toBeGreaterThan(low)
    expect(turned(0)).toBe(0)
  })

  it("has the lamp say that its filter is full, before it stands still", () => {
    const withFilter = (since: number, doneAt?: number) => {
      const state = after(beside(TANK.can), FILTER.grace + 5)
      const filter = { since, work: 0, ...(doneAt && { doneAt }) }
      return withTown(state, { events: { filter } })
    }
    const { step } = withFilter(0)
    const bad = "scrubber's lamp, bad"
    expect(namesIn(withFilter(step - 1))).toContain(bad)
    expect(namesIn(withFilter(step - 1, step))).not.toContain(bad)
    const stands = withFilter(step - FILTER.grace)
    expect(namesIn(stands)).not.toContain(bad)
    expect(fanIn({ ...stands, step: step + 3 })).toBe(fanIn(stands))
  })
})
