import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { airOf, isScrubbing } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { filter as events } from "@/src/game/sim/events/filter"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { FILTER } from "@/src/game/sim/events/numbers"
import type { WholeState } from "@/src/game/sim/state"
import { NO_INPUT } from "@/src/shared/sim/input"
import { isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { after, beside, pressing, until, withAt } from "./days"

/* The filter of the scrubber is full, and somebody has to clean it by hand. */

const filterOf = (state: WholeState) => state.town?.events?.filter
const holding = { ...NO_INPUT, interactHeld: true }
const at = beside("scrubber")
const coughsFor = (players: readonly string[]) =>
  until(
    eventInTown(innWorld, { seed: 5, players, event: "filter" }),
    (state) => filterOf(state) !== undefined,
  )
const coughs = coughsFor(["ann"])
const stands = after(coughs, FILTER.grace + 1)
const heldFor = (state: WholeState, steps: number, who = ["ann"]) =>
  after(
    after(state, 1, Object.fromEntries(who.map((id) => [id, pressing]))),
    steps,
    Object.fromEntries(who.map((id) => [id, holding])),
  )
const promptFor = (state: WholeState) =>
  actOf(innWorld, state, state.players[0], CONFIG)

describe("the filter that is full", () => {
  it("has the scrubber cough, and everybody told, while it still runs", () => {
    expect(coughs.town!.events!.note!.id).toBe("filterCoughs")
    expect(isScrubbing(coughs)).toBe(true)
    expect(airOf(after(coughs, 100))).toBe(airOf(coughs))
    expect(stateOf(coughs, innWorld)).not.toBeNull()
  })

  it("stops it if nobody comes within the hour, as if there was no power", () => {
    expect(isPowerOut(stands)).toBe(false)
    expect(isScrubbing(stands)).toBe(false)
    expect(airOf(after(stands, 100))).toBe(airOf(stands) - 100)
    expect(stands.town!.events!.note!.id).toBe("filterStands")
  })

  it("is cleaned by who holds E at it, for as long as that takes", () => {
    for (const before of [coughs, stands]) {
      const there = withAt(before, at)
      expect(promptFor(there)).toMatchObject({ act: { does: "clean" } })
      const half = heldFor(there, FILTER.takes / 2)
      expect(filterOf(half)!.doneAt).toBeUndefined()
      expect(stateOf(half, innWorld)).not.toBeNull()
      // It can be left, and gone on with.
      const left = after(half, 50)
      expect(filterOf(left)!.work).toBe(filterOf(half)!.work)
      const done = heldFor(left, FILTER.takes / 2 + 1)
      expect(filterOf(done)!.doneAt).toBeDefined()
      expect(stateOf(done, innWorld)).not.toBeNull()
      expect(isScrubbing(done)).toBe(true)
      expect(isScrubbing(after(done, FILTER.grace + 1))).toBe(true)
      expect(done.town!.events!.note!.id).toBe("filterClean")
      expect(promptFor(done)).not.toMatchObject({ kind: "event" })
    }
  })

  it("isn't full anew while it still is", () => {
    const again = events.start(innWorld, stands, CONFIG)
    expect(filterOf(again)).toEqual(filterOf(stands))
  })

  it("isn't cleaned from elsewhere, nor by who only stands there", () => {
    const away = withAt(coughs, innWorld.desk)
    expect(promptFor(away)).not.toMatchObject({ kind: "event" })
    expect(filterOf(heldFor(away, 20))!.work).toBe(0)
    expect(filterOf(after(withAt(coughs, at), 20))!.work).toBe(0)
  })

  it("leaves the generator to be filled by who stands at that", () => {
    const there = withAt(coughs, beside("generator"))
    expect(promptFor(there)).toMatchObject({ kind: "refuel" })
  })

  it("goes twice as fast with two at it", () => {
    const two = coughsFor(["ann", "bob"])
    const there = withAt(withAt(two, at, "ann"), at, "bob")
    const [one, both] = [["ann"], ["ann", "bob"]].map(
      (who) => filterOf(heldFor(there, 20, who))!.work,
    )
    expect(both).toBe(2 * one)
  })

  it("leaves what came out of it on the floor until the next day", () => {
    const done = heldFor(withAt(coughs, at), FILTER.takes)
    expect(filterOf(after(done, 300))).toBeDefined()
    const day = { ...done, step: done.step + CONFIG.stepsPerDay }
    expect(filterOf(after(day, 1))).toBeUndefined()
  })
})
