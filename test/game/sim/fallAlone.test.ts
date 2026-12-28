import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { stepsIn } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, hidden, until, withAt, withTown } from "./days"

/* One of two falls out there, whichever of them it is, while the other is at the inn or out too. */

const NOON = (24 + 12) * 60
const noon = atTime(begun(["ann", "bob"]), NOON)
const playerOf = ({ players }: WholeState, id: string) =>
  players.find((each) => each.id === id)!
const withOne = (
  state: WholeState,
  id: string,
  more: Partial<Fighter>,
): WholeState => {
  const { fighters } = state.yard!
  const own = { ...fighters[id], ...more }
  return {
    ...state,
    yard: { ...state.yard!, fighters: { ...fighters, [id]: own } },
  }
}
const fallen = (state: WholeState, id: string) =>
  withOne(state, id, { hearts: 0, down: { since: state.step, helped: 0 } })
const isIn = (id: string) => (state: WholeState) => !isOut(state, id)

describe.each([
  ["ann", "bob"],
  ["bob", "ann"],
])("%s falls", (one, other) => {
  const carrying = (state: WholeState) =>
    withTown(state, {
      night: {
        ...state.town!.night!,
        packs: { ...state.town!.night!.packs, [one]: packOf(["wood"]) },
      },
    })
  const alone = fallen(
    carrying(hidden(goOut(noon, noon.town!, false, [one]))),
    one,
  )

  describe("alone out there", () => {
    const home = until(alone, isIn(one), {}, NIGHT.lost + 5)

    it("is in bed a moment later, and the other goes on all the while", () => {
      expect(playerOf(home, one).inBed).toBeDefined()
      expect(playerOf(home, other).inBed).toBeUndefined()
      expect(playerOf(home, other).place).toEqual(playerOf(alone, other).place)
      expect(home.step - alone.step).toBeLessThan(NIGHT.lost + 5)
      expect(home.town!.night).toBeUndefined()
      expect(home.town!.news![one].kind).toBe("down")
      const sent = JSON.parse(JSON.stringify(home)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(home)
    })

    it("wakes up three hours later, at the usual pace of the day", () => {
      const steps = Math.ceil(stepsIn(DAY.sleeps, TOWN_CONFIG))
      const before = after(home, steps - 5)
      expect(before.step).toBe(home.step + steps - 5)
      expect(playerOf(before, one).inBed).toBeDefined()
      expect(playerOf(after(before, 10), one).inBed).toBeUndefined()
    })

    it("has their suitcase lie there on the next trip, also if that is the other's", () => {
      expect(home.town!.bags.map(({ owner }) => owner)).toEqual([one])
      const next = after(withAt(home, innWorld.wayOut!, other), 2)
      expect(isOut(next, other)).toBe(true)
      const [bag] = next.town!.night!.bags
      expect(bag).toMatchObject({ owner: one, what: ["wood"] })
      expect(next.town!.bags).toEqual([])
    })
  })

  describe("while the window of the other is gone for a moment", () => {
    const gone = { [other]: { ...NO_INPUT, away: "briefly" as const } }
    const out = hidden(goOut(noon, noon.town!))
    const night = {
      ...out.town!.night!,
      packs: { ...out.town!.night!.packs, [other]: packOf(["metal"]) },
    }
    const both = fallen(withTown(out, { night }), one)

    it("wakes up in bed, and leaves the other out there with their things", () => {
      const home = until(both, isIn(one), gone, NIGHT.lost + 5)
      expect(playerOf(home, one).inBed).toBeDefined()
      expect(isOut(home, other)).toBe(true)
      const later = after(after(home, NIGHT.lost + 5, gone), 2)
      expect(isOut(later, other)).toBe(true)
      expect(later.yard!.fighters[other].away).toBeUndefined()
      expect(later.yard!.phase.kind).toBe("fight")
      expect(later.town!.night!.packs[other]).toEqual(night.packs[other])
      expect(
        stateOf(JSON.parse(JSON.stringify(later)), innWorld),
      ).not.toBeNull()
    })

    it("lies there on for them to help if they are back in time", () => {
      const back = after(both, NIGHT.lost / 2, gone)
      const later = after(back, 3 * NIGHT.lost)
      expect(isOut(later, one) && isOut(later, other)).toBe(true)
      expect(later.yard!.fighters[one].down).toBeDefined()
    })
  })

  it("is found by the other who comes out in time, on the same trip", () => {
    const soon = after(alone, NIGHT.lost / 2)
    const both = after(withAt(soon, innWorld.wayOut!, other), 2)
    const { x, y } = both.yard!.fighters[one]
    const beside = withOne(both, other, { x: x + 1000, y })
    const holds = { [other]: { ...NO_INPUT, interactHeld: true } }
    const up = until(
      beside,
      ({ yard }) => yard!.fighters[one].down === undefined,
      holds,
      400,
    )
    expect(isOut(up, one) && isOut(up, other)).toBe(true)
  })

  describe("with the other out there too", () => {
    const both = fallen(carrying(hidden(goOut(noon, noon.town!))), one)

    it("lies there for as long as the other stays", () => {
      const later = after(both, 3 * NIGHT.lost)
      expect(later.yard!.fighters[one].down).toBeDefined()
    })

    it("wakes up in bed once the other has gone in without them", () => {
      const night = both.town!.night!
      const there = withTown(withOne(both, other, middleOf(TOWN.home.door)), {
        night: { ...night, leaves: { [other]: 0 } },
      })
      const first = until(there, isIn(other), {}, NIGHT.leaves + 5)
      expect(isOut(first, one)).toBe(true)
      expect(playerOf(first, other).inBed).toBeUndefined()
      const home = until(first, isIn(one), {}, NIGHT.lost + 5)
      const { inBed, sleepsUntil } = playerOf(home, one)
      expect(inBed).toBeDefined()
      expect(sleepsUntil! - home.step).toBe(
        Math.ceil(stepsIn(DAY.sleeps, TOWN_CONFIG)),
      )
      expect(home.town!.bags.map(({ owner }) => owner)).toEqual([one])
      expect(playerOf(home, other).inBed).toBeUndefined()
    })
  })
})
