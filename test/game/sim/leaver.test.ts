import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { firstMorning } from "@/src/game/sim/firstMorning"
import type { Town, WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { lineOf } from "@/src/outside/town/sim/lines"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { FLOOR } from "../../sim/bots"
import { after, pressing, until, withAt, withTown } from "./days"

/* The one guest of the first morning, and what they tell whoever checks them out. */

const morning = firstMorning(innWorld, { seed: 5, players: ["ann", "bob"] })
const [{ id: leaver }] = morning.guests
const guestIn = ({ guests }: WholeState) =>
  guests.find(({ id }) => id === leaver)
const planOf = (state: WholeState) => guestIn(state)?.plan
const atDesk = until(morning, (state) => planOf(state) === "checkOut", {}, 6000)
const beside = withAt(atDesk, guestIn(atDesk)!.place, "ann")

/** Presses on, with a step in between, until something is so. */
const pressedUntil = (
  from: WholeState,
  isSo: (state: WholeState) => boolean,
) => {
  let state = from
  for (let i = 0; i < 60; i += 1) {
    if (isSo(state)) return state
    state = after(after(state, 1, { ann: pressing }), 1)
  }
  throw new Error("It never came to that")
}

describe("the guest who checks out on the first morning", () => {
  const paid = pressedUntil(beside, (state) => state.payments.length > 0)

  it("tells whoever has checked them out of a place that nobody has emptied", () => {
    expect(paid.town!.talks.ann).toEqual({
      ...{ who: leaver, line: "leaverTells", page: 0 },
    })
    expect(paid.town!.talks.bob).toBeUndefined()
    expect(homeHudOf(innWorld, paid, "bob")!.slip).toEqual([
      { id: "fridge", isDone: false },
    ])
    expect(stateOf(paid, innWorld)).not.toBeNull()
  })

  it("stays until they have been heard out, and then leaves", () => {
    const later = after(paid, 200)
    expect(guestIn(later)!.place).toEqual(guestIn(paid)!.place)
    expect(later.town!.talks.ann).toBeDefined()
    let told = later
    for (let i = 0; i < lineOf("leaverTells").pages; i += 1)
      told = after(told, 1, { ann: pressing })
    expect(told.town!.talks.ann).toBeUndefined()
    expect(planOf(until(told, (state) => !guestIn(state)))).toBeUndefined()
  })

  it("is heard from wherever one can check them out", () => {
    const { unitsPerTile: tile } = TOWN_CONFIG
    const guest = guestIn(atDesk)!.place
    const near = FLOOR.cells.filter(({ at }) => {
      const far = farBetween(at, guest)
      return far < 4 * tile && far > 2 * tile
    })
    const paidFrom = near
      .filter((_, i) => i % 9 === 0)
      .flatMap(({ at }) => {
        let state = withAt(atDesk, at, "ann")
        for (let i = 0; i < 60 && state.payments.length === 0; i += 1)
          state = after(after(state, 1, { ann: pressing }), 1)
        return state.payments.length > 0 ? [state] : []
      })
    expect(paidFrom.length).toBeGreaterThan(5)
    for (const state of paidFrom)
      expect(after(state, 20).town!.talks.ann).toBeDefined()
  })

  it("leaves if whom they tell it has left the game, but not for a moment's silence", () => {
    const silent = (away: "briefly" | "forGood") => ({
      ann: { ...NO_INPUT, away },
    })
    expect(after(paid, 20, silent("briefly")).town!.talks.ann).toBeDefined()
    expect(after(paid, 2, silent("forGood")).town!.talks).toEqual({})
  })

  it("tells it once", () => {
    const [ann] = beside.players
    const again = { ...paid.town!, talks: {} }
    const after_ = after({ ...paid, town: again }, 40, { ann: pressing })
    expect(after_.town!.talks[ann.id]).toBeUndefined()
  })

  it("tells nobody if nobody has seen to them", () => {
    const gone = until(atDesk, ({ payments }) => payments.length > 0, {}, 6000)
    expect(gone.town!.heard).toEqual([])
    expect(gone.town!.talks).toEqual({})
  })
})

describe("whoever checks out after them", () => {
  const { leaver: _, ...later } = beside.town!
  void _
  const paid = (more: Partial<Town>) =>
    pressedUntil(
      { ...beside, town: { ...later, ...more } },
      ({ payments }) => payments.length > 0,
    ).town!

  it("tells of the first who is shut in out there, and stays for it", () => {
    const { talks, heard } = paid({})
    expect(talks.ann).toEqual({ who: leaver, line: "tellerTells", page: 0 })
    expect(heard).toEqual(["armorer"])
    const next = after(
      pressedUntil(
        { ...beside, town: later },
        ({ payments }) => payments.length > 0,
      ),
      200,
    )
    expect(next.town!.talks.ann).toBeDefined()
    expect(stateOf(next, innWorld)).not.toBeNull()
  })

  it("has nothing to tell of who was heard of, or is home already", () => {
    expect(paid({ heard: ["armorer"] }).talks).toEqual({})
    const armorer = { since: 0, place: innWorld.wayOut!, thanked: [] }
    expect(paid({ residents: { armorer } }).talks).toEqual({})
  })
})

describe("the place that they tell of", () => {
  it("is on the map, with food in it for as long as nobody has brought any", () => {
    const map = mapOf()
    const full = map.spots.filter(({ always }) => always === "food")
    expect(full.map((spot) => placeNameOf(map, spot))).toContain("dinerKitchen")
  })

  it("is struck off once somebody has brought food home", () => {
    const heard = withTown(morning, { heard: ["fridge"], had: ["food"] })
    expect(homeHudOf(innWorld, heard, "ann")!.slip).toEqual([
      { id: "fridge", isDone: true },
    ])
  })
})
