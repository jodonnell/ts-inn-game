import { describe, expect, it } from "vitest"
import { MEETING } from "@/src/game/sim/refuge/numbers"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { PEOPLE, type Thing } from "@/src/game/sim/refuge/state"
import type { Wishes } from "@/src/game/sim/refuge/wishes"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { asOne, walkerOf } from "@/src/game/sim/spotter/seats"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { inTown } from "@/src/game/sim/refuge/places"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { blockAt, CROSSINGS, STATION } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { LootId } from "@/src/outside/town/sim/place"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut, opened } from "./out"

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
const at = (
  state: SpotterState,
  { x, y }: Point,
  who = WALKER,
): SpotterState => {
  const { yard } = state
  const own = { ...yard.fighters[who], x: Math.round(x), y: Math.round(y) }
  const fighters = { ...yard.fighters, [who]: own }
  return { ...state, yard: { ...yard, foes: {}, fighters } }
}
/** They press E there, */
const asks = (state: SpotterState, there: Point, who = WALKER) =>
  step(at(state, there, who), { [who]: { interactPressed: true } })
/** and answer this. */
const says = (
  state: SpotterState,
  there: Point,
  choice: string,
  who = WALKER,
) => step(asks(state, there, who), { [who]: { choice } })
/** All four want this now. */
const asking = (state: SpotterState, wants: Thing): SpotterState => {
  const wishes = Object.fromEntries(
    PEOPLE.map((who) => [who, { hearts: 3, wants }]),
  ) as unknown as Wishes
  return { ...state, refuge: { ...state.refuge, wishes } }
}
const heardBy = (state: SpotterState, who: string) =>
  talkOf(asOne(state, who).refuge)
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
    ...opened(state),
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
    expect(Object.keys(yard.fighters)).toEqual([WALKER, PILOT])
    for (const each of Object.values(yard.fighters))
      expect(blockAt(yard.map, each)).toBe(0)
  })

  it("has somebody to talk to wherever the diner is", () => {
    const state = begin()
    for (const who of PEOPLE) {
      const talks = asks(state, personAt(state, who))
      expect(heardBy(talks, WALKER)?.with).toBe(who)
    }
  })

  it("has whom one looks at answer, where two are as near", () => {
    const state = begin()
    /** They go up to the boy's bed from beside his mother, and look that way. */
    const withTurnTo = (moveX: 1 | -1) => {
      let next = at(state, personAt(state, "mother"))
      for (let i = 0; i < 30; i += 1)
        next = step(next, { [WALKER]: { moveX: 1 } })
      next = step(next, { [WALKER]: { moveX } })
      return step(next, { [WALKER]: { interactPressed: true } })
    }
    expect(heardBy(withTurnTo(1), WALKER)?.with).toBe("son")
    expect(heardBy(withTurnTo(-1), WALKER)?.with).toBe("mother")
  })

  it("lets each talk to somebody, and answer for themselves alone", () => {
    const one = asks(begin(), personAt(begin(), "mother"))
    const both = asks(one, personAt(one, "cook"), PILOT)
    expect(heardBy(both, WALKER)?.with).toBe("mother")
    expect(heardBy(both, PILOT)?.with).toBe("cook")
    const answered = step(both, { [PILOT]: { choice: "bye" } })
    expect(heardBy(answered, PILOT)).toBeNull()
    expect(heardBy(answered, WALKER)?.with).toBe("mother")
  })

  it("lets one walk about while the other talks", () => {
    const talks = asks(begin(), personAt(begin(), "mother"))
    const next = step(talks, { [PILOT]: { moveX: 1 } })
    const xOf = (state: SpotterState) => state.yard.fighters[PILOT].x
    expect(xOf(next)).toBeGreaterThan(xOf(talks))
  })

  it("moves the people no faster for there being two", () => {
    const home = homeWith(beginOut(), [])
    const next = step(home)
    const [from, to] = [home, next].map(({ refuge }) => refuge.people.mother)
    expect(farBetween(from, to)).toBeLessThanOrEqual(MEETING.speed + 1)
  })

  it("gives nobody the same medicine twice", () => {
    const home = asking(homeWith(beginOut(), ["medicine"]), "medicine")
    const starts = says(home, personAt(home, "mother"), "give:medicine")
    const gone = says(
      ...([starts, personAt(starts, "mechanic"), "give:medicine"] as const),
      PILOT,
    )
    const { bag, hand } = step(gone).refuge
    expect([bag.medicine, hand]).toEqual([0, "well"])
    expect(asOne(step(gone), WALKER).refuge.shot).toBeUndefined()
  })

  it("has a desk that the drone is flown from", () => {
    const state = begin()
    expect(heardBy(asks(state, inDiner(state, STATION)), WALKER)?.with).toBe(
      "station",
    )
  })

  it("sends out whoever goes by the door, and has the other fly", () => {
    for (const [goes, stays] of [
      [WALKER, PILOT],
      [PILOT, WALKER],
    ]) {
      const state = begin()
      const out = says(state, inDiner(state, REFUGE.door), "go", goes)
      expect(out.refuge.phase).toBe("out")
      expect(Object.keys(out.yard.fighters)).toEqual([goes])
      expect(walkerOf(out)).toBe(goes)
      const flown = step(out, { [stays]: { moveX: 1 } })
      expect(flown.hunt.drone.x).toBeGreaterThan(out.hunt.drone.x)
      expect(step(out, { [goes]: { moveX: 1 } }).hunt.drone.x).toBe(
        out.hunt.drone.x,
      )
    }
  })

  it("has who flew at the desk when the other comes home", () => {
    const home = homeWith(beginOut(), [])
    const { x, y } = home.yard.fighters[PILOT]
    expect({ x, y }).toEqual(inDiner(home, STATION))
  })

  it("has each of them eat for themselves", () => {
    const home = homeWith(beginOut(), ["tins", "tins"])
    const fed = says(home, inDiner(home, REFUGE.fire), "eat:food", PILOT)
    expect(asOne(fed, PILOT).refuge.ate).toBe(true)
    expect(asOne(fed, WALKER).refuge.ate).toBe(false)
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
    const home = asking(
      homeWith(beginOut(), ["medicine", "battery", "tins"]),
      "battery",
    )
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
    const none = { ...hungry, own: { [WALKER]: { ate: false } } }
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
