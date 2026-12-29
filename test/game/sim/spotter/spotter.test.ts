import { describe, expect, it } from "vitest"
import { PEOPLE } from "@/src/game/sim/refuge/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { inTown } from "@/src/game/sim/refuge/places"
import { isInDoor } from "@/src/outside/town/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { blockAt, CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { LootId } from "@/src/outside/town/sim/place"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

const [WALKER, PILOT] = ["p1", "p2"]
const begin = (seed = 3) => beginSpotter({ seed, players: [WALKER, PILOT] })
const step = (
  state: SpotterState,
  inputs: Readonly<Record<string, Partial<PlayerInput>>> = {},
) =>
  tickSpotter(
    state,
    Object.fromEntries(
      [WALKER, PILOT].map((id) => [id, { ...NO_INPUT, ...inputs[id] }]),
    ),
  )
const at = (state: SpotterState, { x, y }: Point): SpotterState => {
  const { yard } = state
  const own = { ...yard.fighters[WALKER], x: Math.round(x), y: Math.round(y) }
  return { ...state, yard: { ...yard, foes: {}, fighters: { [WALKER]: own } } }
}
/** The walker presses E there, and answers this. */
const says = (state: SpotterState, there: Point, choice: string) =>
  step(step(at(state, there), { [WALKER]: { interactPressed: true } }), {
    [WALKER]: { choice },
  })
const inDiner = (
  state: SpotterState,
  spot: Readonly<{ x: number; y: number }>,
) => inTown(state.yard.map, spot)
const personAt = (state: SpotterState, who: (typeof PEOPLE)[number]) => {
  const { x, y } = state.refuge.people[who]
  return inDiner(state, { x: x / 3200, y: y / 3200 })
}
/** Away from the door, and then in it, with this in the backpack. */
const homeWith = (state: SpotterState, what: readonly LootId[]) => {
  const { night } = state.town!
  const packs = { [WALKER]: packOf(what, 24) }
  const has = {
    ...state,
    town: { ...state.town!, night: { ...night!, packs } },
  }
  const away = step(at(has, CROSSINGS[0]))
  return step(at(away, middleOf(mapOf(away.yard.map).home.door)))
}

describe("a round for one who walks and one who watches", () => {
  it("begins in the diner, among those who need things", () => {
    const { yard, refuge, town } = begin()
    expect(refuge.phase).toBe("leaving")
    expect(town?.night).toBeUndefined()
    expect(Object.keys(yard.fighters)).toEqual([WALKER])
    expect(blockAt(yard.map, yard.fighters[WALKER])).toBe(0)
  })

  it("has somebody to talk to wherever the diner is", () => {
    const state = begin()
    for (const who of PEOPLE) {
      const there = at(state, personAt(state, who))
      const { refuge } = step(there, { [WALKER]: { interactPressed: true } })
      expect(talkOf(refuge)?.with).toBe(who)
    }
  })

  it("has the drone over the room itself while they are in there", () => {
    for (const state of [begin(), homeWith(beginOut(), [])]) {
      const { drone } = state.hunt
      const map = mapOf(state.yard.map)
      const { area } = map.buildings.find(({ id }) => id === "diner")!
      expect(isInDoor({ ...map.home, door: area }, drone)).toBe(true)
    }
  })

  it("lets only the walker talk", () => {
    const there = at(begin(), personAt(begin(), "mother"))
    const { refuge } = step(there, { [PILOT]: { interactPressed: true } })
    expect(talkOf(refuge)).toBeNull()
  })

  it("goes out by the door, into the town as it is around the diner", () => {
    const state = begin()
    const out = says(state, inDiner(state, REFUGE.door), "go")
    expect(out.refuge.phase).toBe("out")
    expect(out.yard.map).toBe(state.yard.map)
    expect(out.yard.foes).toEqual({})
    expect(Object.keys(out.town!.night!.lies).length).toBeGreaterThan(10)
  })

  it("always has the medicine in the ambulance on the first trip", () => {
    for (const seed of [1, 2, 3, 4]) {
      const { lies } = beginOut(seed).town!.night!
      const [, all] = Object.entries(lies).find(([id]) =>
        id.startsWith("ambulance"),
      )!
      expect(all).toContain("medicine")
    }
  })

  it("brings home what was found, for those in there", () => {
    const home = homeWith(beginOut(), ["medicine", "battery", "tins"])
    expect(home.refuge.phase).toBe("evening")
    expect(home.refuge.bag).toMatchObject({ medicine: 1, battery: 1, food: 1 })
    expect(blockAt(home.yard.map, home.yard.fighters[WALKER])).toBe(0)
    const gives = says(home, personAt(home, "mechanic"), "give:battery")
    expect(gives.refuge.machine).toBe("tonight")
  })

  it("may be ended with nothing, or with less than all that they need", () => {
    expect(homeWith(beginOut(), []).refuge.phase).toBe("evening")
  })

  it("has who falls out there carried home without any of it", () => {
    const out = beginOut()
    const packs = { [WALKER]: packOf(["medicine"], 24) }
    const since = out.step - NIGHT.lost
    const lost: SpotterState = {
      ...out,
      yard: { ...out.yard, phase: { kind: "lost", since } },
      town: { ...out.town!, night: { ...out.town!.night!, packs } },
    }
    const home = step(lost)
    expect(home.refuge).toMatchObject({ phase: "evening", fell: true })
    expect(home.refuge.bag.medicine).toBe(0)
  })

  it("goes on over a night to another trip, with nothing left of the first", () => {
    const home = homeWith(beginOut(), ["medicine"])
    const morning = says(home, inDiner(home, REFUGE.bed), "sleep")
    expect(morning.refuge.phase).toBe("morning")
    const up = step(morning, { [WALKER]: { choice: "wake" } })
    const out = says(up, inDiner(up, REFUGE.door), "go")
    expect(out.refuge).toMatchObject({ phase: "out", day: 2 })
    expect(out.hunt).toMatchObject({ rang: {}, known: {}, scent: [] })
    expect(out.hunt.shiftsFrom).toBeGreaterThan(out.step)
    expect(out.yard.map).toBe(home.yard.map)
  })

  it("leaves nobody hunting, and nothing sounding, at home", () => {
    const out = beginOut()
    const rings = { ...out, hunt: { ...out.hunt, rang: { diner: out.step } } }
    const home = homeWith(rings, [])
    expect(home.yard.foes).toEqual({})
    expect(home.hunt.rang).toEqual({})
  })

  it("forgives one hit, and one more for who has eaten", () => {
    const { hearts, gear, blue } = beginOut().yard.fighters[WALKER]
    expect(hearts).toBe(HUNT.hearts)
    expect(gear?.hearts).toBe(hearts)
    expect(blue?.left).toBe(1)
    const hungry = begin()
    const none = { ...hungry, refuge: { ...hungry.refuge, ate: false } }
    const out = says(none, inDiner(none, REFUGE.door), "go")
    expect(out.yard.fighters[WALKER].blue).toBeUndefined()
  })

  it("gives longer outdoors than the small town, and longer with the air on", () => {
    const long = (machine: "dead" | "mended") => {
      const state = begin()
      const of = { ...state, refuge: { ...state.refuge, machine } }
      const out = says(of, inDiner(of, REFUGE.door), "go")
      return out.town!.night!.outdoors[WALKER]
    }
    expect(long("mended")).toBeGreaterThan(long("dead"))
    expect(long("dead")).toBe(HUNT.outdoors.bad)
  })
})
