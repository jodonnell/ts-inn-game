import { describe, expect, it } from "vitest"
import { isNight } from "@/src/outside/town/sim/check"
import { clockOf } from "@/src/outside/town/sim/clock"
import { FILTERS, WARES, type WareId } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { TownMap } from "@/src/outside/town/sim/place"
import type { Street } from "@/src/outside/town/sim/stepStreet"
import { NO_INPUT } from "@/src/shared/sim/input"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { at, FIELD, played, street, withFighter, withNight } from "./field"

const HUT = { ...at(40, 5), width: 6 * 3200, height: 6 * 3200 }
const map: TownMap = {
  ...FIELD,
  buildings: [{ id: "hut", area: HUT, doorways: [] }],
}
const inHut = at(43, 8)
const { most } = NIGHT.clock
/** With only so many steps left outdoors. */
const nearlyOut = (from: Street, left: number, id = "ann") =>
  withNight(from, { spent: { ...from.night.spent, [id]: most - left } })
const run = (from: Street, steps: number, inputs = {}) =>
  played(from, steps, inputs, { map }).at(-1)!
const isDown = ({ yard }: Street, id = "ann") =>
  yard.fighters[id].down !== undefined

describe("the time that one has outdoors", () => {
  it("is a minute, and runs from the first step on", () => {
    expect(clockOf(map, street(), "ann")).toEqual({ left: most, runs: true })
    expect(most / 20).toBe(60)
    expect(clockOf(map, run(street(), 20), "ann")!.left).toBe(most - 20)
  })

  it("goes by how long each can be out there on that trip", () => {
    const from = street(["ann", "bob"])
    const long = withNight(from, { outdoors: { ann: 2 * most, bob: most } })
    const after = run(withNight(long, { spent: { ann: most, bob: most } }), 5)
    expect(clockOf(map, after, "ann")!.left).toBe(most - 5)
    expect(isDown(after)).toBe(false)
    expect(isDown(after, "bob")).toBe(true)
  })

  it("stands still indoors, and goes on from there outside", () => {
    const inside = run(withFighter(street(), inHut), 30)
    expect(clockOf(map, inside, "ann")).toEqual({ left: most, runs: false })
    const out = run(withFighter(inside, at(30, 15)), 5)
    expect(clockOf(map, out, "ann")).toEqual({ left: most - 5, runs: true })
  })

  it("stands still in the inn's door too", () => {
    const { door } = map.home
    const inDoor = { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    const there = run(withFighter(street(), inDoor), 5)
    expect(clockOf(map, there, "ann")!.left).toBe(most)
  })

  it("is the end of who has none left", () => {
    const from = nearlyOut(street(), 3)
    expect(isDown(run(from, 2))).toBe(false)
    const after = run(from, 4)
    expect(after.yard.fighters.ann.hearts).toBe(0)
    expect(after.yard.phase.kind).toBe("lost")
  })

  it("is each player's own, and nobody gets up again who has none left", () => {
    const two = street(["ann", "bob"])
    const beside = withFighter(two, { ...two.yard.fighters.ann }, "bob")
    const helps = { bob: { ...NO_INPUT, interactHeld: true } }
    const after = run(nearlyOut(beside, 1), 2 * YARD.fighter.helpSteps, helps)
    expect(isDown(after)).toBe(true)
    expect(isDown(after, "bob")).toBe(false)
    expect(after.yard.phase.kind).toBe("fight")
  })

  it("doesn't run for who lies there and can be helped", () => {
    const down = { hearts: 0, down: { since: 0, helped: 0 } }
    const from = withFighter(street(["ann", "bob"]), down)
    const after = run(from, 10)
    expect(clockOf(map, after, "ann")!.left).toBe(most)
    expect(clockOf(map, after, "bob")!.left).toBe(most - 10)
  })

  describe("with a filter for the mask", () => {
    const filtered = (owns: readonly WareId[]) =>
      street(["ann", "ben"], FIELD, 1, owns)
    const left = (from: Street) => clockOf(map, from, "ann")!.left

    it("is longer with each of them, and two minutes with the first", () => {
      expect(left(filtered(["filter"])) / 20).toBe(120)
      const all = FILTERS.map((_, i) => left(filtered(FILTERS.slice(0, i + 1))))
      expect(all).toEqual([...new Set(all)].toSorted((a, b) => a - b))
      expect(all[0]).toBeGreaterThan(most)
    })

    it("goes on past the first minute, and ends all the same", () => {
      const from = nearlyOut(filtered(["filter"]), 0)
      expect(isDown(run(from, 5))).toBe(false)
      const late = withNight(from, {
        spent: { ann: WARES.filter.outdoors - 2 },
      })
      expect(isDown(run(late, 2))).toBe(true)
    })

    it("is let in from a friend's window, but no more time than there is", () => {
      const { night } = filtered(["filter"])
      const spending = (steps: number, of = night) =>
        isNight({ ...of, spent: { ann: steps } })
      expect(spending(WARES.filter.outdoors)).toBe(true)
      expect(spending(WARES.filter.outdoors + 1)).toBe(false)
      expect(spending(most, filtered([]).night)).toBe(true)
      expect(spending(most + 1, filtered([]).night)).toBe(false)
    })
  })
})
