import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { minuteOutside, openingInTown } from "@/src/game/sim/opening"
import { THINGS } from "@/src/game/sim/openingActs"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { packOf } from "@/src/outside/town/sim/packing"
import { DAY } from "@/src/outside/town/sim/hours"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { isOn, roomAt } from "@/src/sim/world"
import { frontDoorOf } from "@/src/sim/ways"
import { doorstepOf } from "@/src/game/sim/places"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { after, pressing, until, withAt, withTown } from "./days"

/* From the lean-to out for the first trip, and home from it. */

const opens = (players: readonly string[], more: Partial<Opening>) => {
  const state = openingInTown(innWorld, { seed: 5, players })
  const opening = { ...state.town!.opening!, at: "seeks" as const, ...more }
  return withTown(state, { opening })
}
const outside = innWorld.wayOut!
const isOut = ({ yard }: WholeState) => yard !== undefined
const isIn = (state: WholeState) => !isOut(state)

/** With this player in the inn's door, and a can of fuel in their backpack. */
const inDoor = (state: WholeState, id: string): WholeState => {
  const { night } = state.town!
  const { fighters } = state.yard!
  const own = { ...fighters[id], ...middleOf(TOWN.home.door) }
  const packs = { ...night!.packs, [id]: packOf(["littleFuel"]) }
  return {
    ...withTown(state, { night: { ...night!, packs } }),
    yard: { ...state.yard!, fighters: { ...fighters, [id]: own } },
  }
}

it("leads out and home on their feet, however long they took in the dark", () => {
  const late = withAt(opens(["ann", "bob"], { took: THINGS }), outside)
  const out = until({ ...late, step: 25_000 }, isOut, {}, 5)
  const home = until(inDoor(out, "ann"), isIn, {}, 40)
  expect(home.town!.stock.littleFuel).toBe(1)
  expect(home.players.every(({ inBed }) => inBed === undefined)).toBe(true)
})

describe.each([[["ann"]], [["ann", "bob"]]])("the way out for %j", (all) => {
  const ready = withAt(opens(all, { took: THINGS }), outside)
  const out = until(ready, isOut, {}, 5)

  it("is the first trip, for all of them, once they have it all", () => {
    expect(out.town!.night!.first).toBeDefined()
    expect(Object.keys(out.yard!.fighters)).toEqual(all)
    expect(out.town!.opening).toBeDefined()
    expect(stateOf(out, innWorld)).not.toBeNull()
  })

  it("isn't yet for who lacks any of the three", () => {
    for (const left of THINGS) {
      const took = THINGS.filter((each) => each !== left)
      expect(isIn(after(withAt(opens(all, { took }), outside), 600))).toBe(true)
    }
  })

  it("goes by with the inn standing still, in the middle of the night", () => {
    const late = after({ ...out, step: out.step + 30_000 }, 100)
    expect(late.guests).toEqual(out.guests)
    expect(isOut(late)).toBe(true)
    expect(minuteOutside(late)).toBe(minuteOutside(out))
    expect(minuteOutside(late)).toBeGreaterThan(DAY.evening)
    expect(minuteOutside(late)).toBeLessThan(DAY.dawn)
  })

  it("leads home to the lobby, with the fuel and nothing else to tell", () => {
    const home = until(inDoor(out, all.at(-1)!), isIn, {}, 40)
    const { stock, tank, opening, news, night } = home.town!
    expect(opening!.at).toBe("pours")
    expect(stock.littleFuel).toBe(1)
    expect([tank, news, night]).toEqual([0, undefined, undefined])
    // The fuel is put down by itself, so it is no first time to be told to put things away.
    expect(home.town!.unpacks ?? {}).toEqual({})
    for (const { place, inBed } of home.players) {
      expect(roomAt(innWorld, place)).toBe(roomAt(innWorld, innWorld.desk))
      expect(inBed).toBeUndefined()
    }
    expect(home.step).toBe(1)
    const later = after(home, 100)
    expect(stateOf(later, innWorld)).not.toBeNull()
    expect(later.town!.opening!.at).toBe("pours")
  })
})

it("is through the front door, by E anywhere before it, whatever can be bought there", () => {
  const state = opens(["ann"], { took: THINGS })
  const [before] = Object.values(innWorld.rooms.lobby.doors)
    .filter(({ to }) => to.room === roomAt(innWorld, outside))
    .map(({ doorway }) => middleOf(doorway!))
  const { unitsPerTile: tile } = TOWN_CONFIG
  const spots = [-1.5, -0.75, 0, 0.75, 1.5].map((off) => ({
    ...{ x: before.x + off * tile, y: before.y + tile },
  }))
  const opened = spots.flatMap((place) => {
    const there = withAt(state, place)
    const { tap } = interactionsOf(
      ...([innWorld, there, there.players[0], TOWN_CONFIG] as const),
    )
    if (tap?.kind !== "door") return []
    return [after(there, 1, { ann: pressing }).doors[tap.door]]
  })
  expect(opened.length).toBeGreaterThan(2)
  expect(opened.every(Boolean)).toBe(true)
})

it("goes no further than the step before the door, for who may not go yet", () => {
  const door = frontDoorOf(innWorld)!
  const state = opens(["ann"], { took: [] })
  const before = withAt(
    { ...state, doors: { ...state.doors, [door.id]: true } },
    { x: door.x + door.width / 2, y: door.y + TOWN_CONFIG.unitsPerTile },
  )
  const { place } = after(before, 100, { ann: { ...NO_INPUT, moveY: -1 } })
    .players[0]
  expect(roomAt(innWorld, place)).toBe(roomAt(innWorld, outside))
  expect(isOn(place, doorstepOf(innWorld)!)).toBe(true)
})

describe("who waits at the door for the other", () => {
  const both = opens(["ann", "bob"], { took: THINGS })
  const one = withAt(both, outside, "ann")

  it("goes out with them after a while", () => {
    expect(isIn(after(one, DAY.waits - 5))).toBe(true)
    expect(isOut(after(one, DAY.waits + 5))).toBe(true)
  })

  it("doesn't wait for who has left", () => {
    const away = { ...NO_INPUT, away: "forGood" as const }
    expect(isOut(after(one, 3, { bob: away }))).toBe(true)
  })

  it("waits for who is only out of touch for a moment", () => {
    const away = { ...NO_INPUT, away: "briefly" as const }
    expect(isIn(after(one, 3, { bob: away }))).toBe(true)
  })

  it("begins to wait anew if they go in again", () => {
    const back = {
      ...withAt(after(one, DAY.waits - 50), both.players[0].place, "ann"),
    }
    const again = withAt(after(back, 60), outside, "ann")
    expect(isIn(after(again, DAY.waits - 5))).toBe(true)
  })
})
