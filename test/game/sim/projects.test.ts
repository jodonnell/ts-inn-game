import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { FIRST_DAY, TOWN_CONFIG as config } from "@/src/game/sim/config"
import { waterIn } from "@/src/game/sim/barrel"
import { building } from "@/src/game/sim/projects"
import { withWeather } from "@/src/game/sim/weather"
import { stepsIn } from "@/src/sim/clock"
import { goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { LOOT, PARTS } from "@/src/outside/town/sim/gives"
import { SHELVES } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { NO_INPUT } from "@/src/shared/sim/input"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { isClosed } from "@/src/sim/openRooms"
import {
  placeOfWork,
  projectsAtFirst,
  stageOf,
  type Material,
  type ProjectId,
} from "@/src/sim/projects"
import { innWorld as world } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import type { Project } from "@/src/sim/state"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  livingHere,
  until,
  withAt,
  withTown,
} from "./days"

/*
 * What is built by hand in an inn with a town around it, with what was brought home: see
 * projects.ts in src/sim for the work itself.
 */

const ALL = projectsAtFirst(world)

const HOLDS = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const GOES_ON = { ...NO_INPUT, interactHeld: true }

const start = (players: readonly string[] = ["ann"]) => begun(players, 5, false)

/** What a stage takes, thing by thing. */
const takenFor = (id: ProjectId, stage = 0): LootId[] =>
  Object.entries(stageOf(id, stage, config)!.takes).flatMap(([what, many]) =>
    Array.from({ length: many }, () => what as Material),
  )

/** With these brought home, and nothing else of that kind. */
const withThings = (state: WholeState, things: readonly LootId[]) => {
  const { stock } = state.town!
  const many = (what: LootId) => things.filter((each) => each === what).length
  const counted = things.map((what) => [what, stock[what] + many(what)])
  return withTown(state, {
    stock: { ...stock, ...(Object.fromEntries(counted) as typeof stock) },
  })
}

const beside = (id: ProjectId, stage = 0): Place => {
  const place = placeOfWork(world, id, stage, config)!
  const { x, y } = middleOf(place)
  const room = world.rooms[roomAt(world, middleOf(place))]
  const off = config.playerHalfSize + 1
  const [floor] = room.floors
  const at =
    y < floor.y + floor.height / 2
      ? { x, y: place.y + place.height + off }
      : { x, y: place.y - off }
  // What stands against a wall at the side is worked on from beside it.
  return isStuck(at, room, config) && place.x === floor.x
    ? { x: place.x + place.width + off, y }
    : at
}

const works = (state: WholeState, steps: number, ids = ["ann"]) => {
  const all = (input: typeof HOLDS) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  return after(after(state, 1, all(HOLDS)), steps, all(GOES_ON))
}

const left = (state: WholeState, id: ProjectId) =>
  takenFor(id).map((what) => innHas(state.town!, what))

describe("a game in the town", () => {
  it("begins without a kitchen, and with the last two rooms boarded up", () => {
    for (const players of [["ann"], ["ann", "bob"]]) {
      const state = start(players)
      expect(stateOf(state, world)).toBe(state)
      expect(Object.keys(state.projects!)).toEqual(ALL)
      expect(isKitchenOpen(state, config)).toBe(false)
      for (const room of ["room-4", "room-5"]) {
        expect(isClosed(world, state, room, config)).toBe(true)
        const { guests } = state
        expect(guests.some((guest) => guest.room === room)).toBe(false)
        expect(state.keys[room]).toBe("rack")
      }
    }
  })

  it("begins with one if that is asked for, which leaves the rooms to do", () => {
    const state = begun()
    expect(stateOf(state, world)).toBe(state)
    expect(isKitchenOpen(state, config)).toBe(true)
    expect(Object.keys(state.projects!)).toEqual(
      ALL.filter((id) => id !== "kitchen"),
    )
    expect(state.town!.had).toContain("burner")
  })
})

describe("what a stage takes", () => {
  it("comes from what was brought home, and all of it has to be there", () => {
    for (const id of ALL) {
      const all = takenFor(id)
      const at = withAt(start(), beside(id))
      const isReady = (things: readonly LootId[]) =>
        after(withThings(at, things), 1).projects![id].ready === true
      expect(isReady([])).toBe(false)
      expect(isReady(all.slice(1))).toBe(false)
      expect(isReady(all)).toBe(true)
    }
  })

  it("isn't ready any more once it is used for something else", () => {
    const has = after(withThings(start(), takenFor("room-4")), 1)
    expect(has.projects!["room-4"].ready).toBe(true)
    const none = withTown(has, {
      stock: { ...has.town!.stock, wood: 0 },
    })
    expect(after(none, 1).projects!["room-4"].ready).toBeUndefined()
  })

  it("is used up once, as work on it begins", () => {
    const all = takenFor("kitchen")
    const at = withAt(withThings(start(), [...all, ...all]), beside("kitchen"))
    expect(left(at, "kitchen")).toEqual(all.map(() => 2 * all.length))
    const begins = works(at, 30)
    expect(begins.projects!.kitchen).toMatchObject({ paid: true })
    expect(left(begins, "kitchen")).toEqual(all.map(() => all.length))
    const goesOn = works(after(begins, 5), 30)
    expect(left(goesOn, "kitchen")).toEqual(all.map(() => all.length))
    expect(stateOf(goesOn, world)).toBe(goesOn)
  })

  it("is only enough for one of two projects that are begun at once", () => {
    const both = ["ann", "bob"]
    const at = withAt(
      withAt(
        withThings(start(both), takenFor("room-4")),
        beside("room-4"),
        "ann",
      ),
      beside("room-5"),
      "bob",
    )
    const state = works(at, 30, both)
    const paid = Object.values(state.projects!).filter(({ paid }) => paid)
    expect(paid).toHaveLength(1)
    expect(innHas(state.town!, "wood")).toBe(0)
    expect(stateOf(state, world)).toBe(state)
  })

  it("is all something that can be found", () => {
    for (const id of ALL)
      for (const { takes } of config.projects[id].stages)
        for (const what of Object.keys(takes)) expect(LOOT).toContain(what)
  })
})

describe("the barrel by the front door", () => {
  const { stages } = config.projects.barrel
  const last = stages.length - 1
  const almost = (stage: number) => {
    const state = withThings(start(["ann", "bob"]), takenFor("barrel", stage))
    const { workSteps } = stages[stage]
    const barrel = { stage, work: workSteps - 2, paid: true as const }
    return withAt(
      { ...state, projects: { ...state.projects, barrel } },
      beside("barrel"),
    )
  }

  it("is there, still empty, once its last stage is done, whoever does it", () => {
    for (const id of ["ann", "bob"]) {
      const before = almost(last)
      expect(stateOf(before, world)).toBe(before)
      const done = works(before, 5, [id])
      expect(done.projects!.barrel).toBeUndefined()
      const { since, left } = done.town!.barrel!
      expect(left).toBe(0)
      expect(since).toBeGreaterThan(before.step)
      expect(since).toBeLessThanOrEqual(done.step)
      expect(stateOf(done, world)).toBe(done)
    }
    expect(works(almost(0), 5).projects!.barrel.stage).toBe(1)
    expect(works(almost(0), 5).town!.barrel).toBeUndefined()
  })

  it("keeps what has fallen into it when other weather comes", () => {
    const { barrel: _, ...projects } = start().projects!
    void _
    const state = { ...withWeather(atTime(start(), 36 * 60), "rain"), projects }
    const built = withTown(state, { barrel: { since: state.step, left: 0 } })
    const wet = { ...built, step: built.step + stepsIn(120, config) }
    expect(waterIn(wet)).toBeGreaterThan(0)
    const dries = building((inn) => ({
      ...inn,
      step: inn.step + 1,
      weather: withWeather(inn, "dry").weather,
    }))(wet, {}, config)
    expect(Math.abs(waterIn(dries) - waterIn(wet))).toBeLessThan(1)
    expect(stateOf(dries, world)).toBe(dries)
  })
})

describe("the shelves for the chest", () => {
  /** With all that both of them take, but for the last few steps of work on this one. */
  const almost = (stage: number, players: readonly string[] = ["ann"]) => {
    const state = withThings(start(players), [
      ...takenFor("shelves"),
      ...takenFor("shelves", 1),
    ])
    const { workSteps } = stageOf("shelves", stage, config)!
    const shelves = { stage, work: workSteps - 2, paid: true as const }
    return withAt(
      withTown(
        { ...state, projects: { ...state.projects, shelves } },
        stage > 0 ? { shelves: stage } : {},
      ),
      beside("shelves"),
    )
  }

  it("are the chest's as soon as each is up, whoever puts it up", () => {
    const { stages } = config.projects.shelves
    expect(stages).toHaveLength(SHELVES.most)
    for (const id of ["ann", "bob"])
      for (const stage of stages.keys()) {
        const before = almost(stage, ["ann", "bob"])
        expect(stateOf(before, world)).toBe(before)
        const done = works(before, 5, [id])
        expect(done.town!.shelves).toBe(stage + 1)
        expect(done.town!.chest).toEqual(before.town!.chest)
        const next = stage + 1 < stages.length
        expect(done.projects!.shelves !== undefined).toBe(next)
        expect(stateOf(done, world)).toBe(done)
      }
  })

  it("aren't there before, nor in a state that has other ones than were built", () => {
    const at = almost(0)
    expect(after(at, 5).town!.shelves).toBeUndefined()
    for (const [stage, shelves] of [
      [0, 1],
      [1, 2],
    ] as const)
      expect(stateOf(withTown(almost(stage), { shelves }), world)).toBeNull()
    const none = withTown(almost(1), {})
    const { shelves: _, ...town } = none.town!
    void _
    expect(stateOf({ ...none, town }, world)).toBeNull()
  })
})

describe("the baker in an inn without a kitchen", () => {
  const withBaker = (state: WholeState) =>
    withThings(
      livingHere(state, {
        baker: { since: FIRST_DAY, place: { ...state.players[0].place } },
      }),
      ["flour"],
    )

  it("sits in the lobby all day, and bakes nothing", () => {
    const lobby = roomAt(world, world.desk)
    let state = until(
      withBaker(atTime(start(), 8 * 60)),
      ({ town }) => town!.residents.baker!.seat !== undefined,
    )
    state = after(atTime(state, 13 * 60), 600)
    expect(findRoom(world, state.town!.residents.baker!.place)).toBe(lobby)
    expect(state.town!.bread).toBeUndefined()
    expect(innHas(state.town!, "flour")).toBe(1)
  })

  it("begins to once there is one", () => {
    const state = after(withBaker(atTime(begun(), 8 * 60)), 2)
    expect(state.town!.bread?.loaves).toBeGreaterThan(0)
  })
})

describe("the burner", () => {
  const { x, y } = { x: 0, y: 0 }
  const burner = { what: "burner" as const, x, y }
  const isOutThere = (state: WholeState, more: Partial<Town>) => {
    const { town } = goOut(state, { ...state.town!, had: ["burner"], ...more })
    return Object.values(town!.night!.lies).flat().includes("burner")
  }

  it("lies out there again if it was lost before it was built in", () => {
    expect(isOutThere(start(), {})).toBe(true)
  })

  it("doesn't as long as it is anywhere, nor once it isn't needed", () => {
    const bag = {
      ...{ x, y },
      owner: "ann",
      what: ["burner" as const],
      foes: [],
    }
    expect(isOutThere(start(), { chest: [burner] })).toBe(false)
    expect(isOutThere(start(), { packs: { ann: [burner] } })).toBe(false)
    expect(isOutThere(start(), { bags: [bag] })).toBe(false)
    expect(isOutThere(begun(["ann"]), {})).toBe(false)
    const paid = { stage: 1, work: 5, paid: true as const }
    const state = start()
    const projects = { ...state.projects, kitchen: paid }
    expect(isOutThere({ ...state, projects }, {})).toBe(false)
  })
})

describe.each(PARTS)("the %s for the scrubber", (part) => {
  /** On how many of these trips one lies out there. */
  const timesOutThere = (state: WholeState, more: Partial<Town> = {}) =>
    Array.from({ length: 12 }, (_, seed) => {
      const { town } = goOut(state, { ...state.town!, seed, ...more })
      return Object.values(town!.night!.lies).flat().includes(part)
    }).filter(Boolean).length

  const [battery, seal] = PARTS
  const at = (stage: number, paid?: true) =>
    withStage(start(), { stage, work: paid ? 5 : 0, ...(paid && { paid }) })
  const withStage = (state: WholeState, scrubber: Project) => ({
    ...state,
    projects: { ...state.projects, scrubber },
  })

  it("lies out there until one is at the inn or with somebody", () => {
    const there = { what: part, x: 0, y: 0 }
    expect(timesOutThere(start())).toBeGreaterThan(3)
    expect(timesOutThere(start(), { chest: [there] })).toBe(0)
    expect(timesOutThere(start(), { packs: { ann: [there] } })).toBe(0)
    // It was brought, and is gone again.
    expect(timesOutThere(start(), { had: [part] })).toBeGreaterThan(3)
  })

  it("is gone on the next trip of a day on which one was brought, but where somebody has seen it", () => {
    const [first] = Array.from({ length: 12 }, (_, seed) =>
      goOut(start(), { ...start().town!, seed }),
    ).filter(({ town }) =>
      Object.values(town!.night!.lies).flat().includes(part),
    )
    const { town } = first
    const { lies } = town!.night!
    const spot = Object.keys(lies).find((id) => lies[id].includes(part))!
    const again = (shown: number, chest: Town["chest"]) => {
      const left = { lies, uncovered: { [spot]: { shown, took: 0 } } }
      const { today, night: _, ...rest } = town!
      void _
      const state = { ...start(), step: first.step }
      const next = goOut(state, {
        ...{ ...rest, chest, today: { ...today!, left } },
      })
      return next.town!.night!.lies
    }
    const many = (of: typeof lies) =>
      Object.values(of)
        .flat()
        .filter((each) => each === part).length
    const brought = [{ what: part, x: 0, y: 0 }]
    expect(again(0, [])).toEqual(lies)
    expect(many(again(0, brought))).toBe(0)
    const seen = again(lies[spot].length, brought)
    expect(seen[spot]).toEqual(lies[spot])
    expect(many(seen)).toBe(lies[spot].filter((each) => each === part).length)
    // All else is as it was left.
    const others = (of: typeof lies) =>
      Object.values(of)
        .flat()
        .filter((each) => each !== part)
    expect(others(again(0, brought))).toEqual(others(lies))
  })

  it("doesn't once it is built in", () => {
    const [before, after] = part === battery ? [1, 2] : [2, 2]
    expect(timesOutThere(at(before))).toBeGreaterThan(3)
    expect(timesOutThere(at(before, true))).toBe(0)
    expect(timesOutThere(at(after)) > 0).toBe(part === seal)
  })

  it("doesn't lie out there once nothing is left to build with it", () => {
    const done = { ...start(), projects: {} }
    expect(timesOutThere(done)).toBe(0)
    expect(timesOutThere(done, { had: [part] })).toBe(0)
  })
})

it("takes no more for the first step of the scrubber than one good trip brings, and a part for each other", () => {
  const { stages } = config.projects.scrubber
  const [first, ...later] = stages.map((_, stage) =>
    takenFor("scrubber", stage),
  )
  expect(packOf(first)).toHaveLength(first.length)
  expect(first.every((what) => what === "metal")).toBe(true)
  expect(later).toHaveLength(PARTS.length)
  for (const [i, part] of PARTS.entries()) {
    expect(later[i].filter((what) => what !== "metal")).toEqual([part])
    expect(later[i]).toContain("metal")
  }
})

it("takes no more for a room of the wing than fits in the first backpack", () => {
  for (const room of world.wings!["east-wing"].guestRooms) {
    const id = room as ProjectId
    const { length } = config.projects[id].stages
    const all = Array.from({ length }, (_, stage) => takenFor(id, stage)).flat()
    expect(all.length).toBeGreaterThan(0)
    expect(packOf(all)).toHaveLength(all.length)
  }
})
