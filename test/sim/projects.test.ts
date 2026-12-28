import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { kitchenTapsIn } from "@/src/sim/cooking"
import { doorOf, isBoardedUp, kitchenDoorOf } from "@/src/sim/doors"
import { litterIn } from "@/src/sim/litter"
import { interactionsOf } from "@/src/sim/interaction"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { isClosed } from "@/src/sim/openRooms"
import {
  placeOfWork,
  projectsAtFirst,
  stageOf,
  withProjects,
  type ProjectId,
} from "@/src/sim/projects"
import { nextRepair } from "@/src/sim/repairs"
import { innWorld as world } from "@/src/sim/rooms"
import { waresFor } from "@/src/sim/shop"
import type { GameState, Project } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { isStuck } from "@/src/sim/walking"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { HOLD, PRESS } from "./states"

/*
 * What is built by hand, stage by stage, instead of bought: see projects.ts. The inn is told
 * whether what a stage takes is at hand.
 */

const TODAY = 2
const ALL = projectsAtFirst(world)
const ROOMS = ALL.filter((id) => Object.hasOwn(world.guestRooms, id))

/** Where somebody stands to work on the stage that a project is at. */
const beside = (id: ProjectId, stage = 0): Place => {
  const place = placeOfWork(world, id, stage, CONFIG)!
  const { x, y } = middleOf(place)
  const off = CONFIG.playerHalfSize + 1
  const room = world.rooms[roomAt(world, middleOf(place))]
  const [floor] = room.floors
  if (place.x >= floor.x + floor.width) return { x: place.x - off, y }
  const at =
    y < floor.y + floor.height / 2
      ? { x, y: place.y + place.height + off }
      : { x, y: place.y - off }
  // What stands against a wall at the side is worked on from beside it.
  return isStuck(at, room, CONFIG) && place.x === floor.x
    ? { x: place.x + place.width + off, y }
    : at
}

const inn = (
  id: ProjectId,
  project: Project,
  players: readonly string[] = ["ann"],
): GameState => {
  const state = withProjects(world, emptyInn(TODAY, 12 * HOUR), ALL)
  const at = beside(id, project.stage)
  return {
    ...state,
    projects: { ...state.projects, [id]: project },
    players: players.map((each, i) => ({
      id: each,
      place: { ...at, x: at.x + i * 100 },
    })),
  }
}

const READY: Project = { stage: 0, work: 0, ready: true }

const step = (state: GameState, inputs = {}): GameState => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}

/** So many steps with E held, from the press on. */
const working = (state: GameState, steps: number, ids = ["ann"]) => {
  const all = (input: typeof PRESS) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  let now = step(state, all(PRESS))
  for (let i = 1; i < steps; i += 1) now = step(now, all(HOLD))
  return now
}
const holdOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).hold

describe("a project", () => {
  it("is only worked on once what its stage takes is at hand", () => {
    for (const id of ALL) {
      const { ready: _, ...lacking } = READY
      void _
      expect(holdOf(inn(id, lacking))?.type).not.toBe("project")
      expect(holdOf(inn(id, READY))).toMatchObject({ type: "project", work: 0 })
    }
  })

  it("is paid as work on it begins, and then needs nothing more", () => {
    const begun = working(inn("kitchen", READY), 30)
    const { kitchen } = begun.projects!
    expect(kitchen.paid).toBe(true)
    expect(kitchen.ready).toBeUndefined()
    expect(kitchen.work).toBeGreaterThan(0)
    expect(holdOf(begun)?.work).toBe(kitchen.work)
  })

  it("keeps the work that was done on it once one leaves", () => {
    const begun = working(inn("kitchen", READY), 30)
    let left = begun
    for (let i = 0; i < 60; i += 1) left = step(left)
    expect(left.projects).toEqual(begun.projects)
  })

  it("goes twice as fast with two", () => {
    const both = ["ann", "bob"]
    const alone = working(inn("room-4", READY, both), 40)
    const together = working(inn("room-4", READY, both), 40, both)
    expect(together.projects!["room-4"].work).toBe(
      2 * alone.projects!["room-4"].work,
    )
  })

  it("goes on to its next stage once one is done, which has to be paid too", () => {
    for (const id of ALL) {
      const { workSteps } = stageOf(id, 0, CONFIG)!
      const almost = inn(id, { stage: 0, work: workSteps - 1, paid: true })
      let now = almost
      for (let i = 0; i < 20 && now.projects![id].stage === 0; i += 1)
        now = step(now, { ann: i === 0 ? PRESS : HOLD })
      expect(now.projects![id]).toEqual({ stage: 1, work: 0 })
    }
  })
})

/** The state once the last stage of a project is done. */
const finished = (id: ProjectId): GameState => {
  const { stages } = CONFIG.projects[id]
  const stage = stages.length - 1
  const work = stages[stage].workSteps - 1
  let now = inn(id, { stage, work, paid: true })
  for (let i = 0; i < 20 && now.projects?.[id]; i += 1)
    now = step(now, { ann: i === 0 ? PRESS : HOLD })
  expect(now.projects?.[id]).toBeUndefined()
  return now
}

describe("the kitchen as a project", () => {
  const door = kitchenDoorOf(world)!

  it("can be walked into while it is built, though it isn't open", () => {
    const state = inn("kitchen", READY)
    expect(stateOf(state, world)).toBe(state)
    expect(isKitchenOpen(state, CONFIG)).toBe(false)
    for (const room of [world.kitchen!, world.passage!])
      expect(isClosed(world, state, room, CONFIG)).toBe(false)
    expect(isBoardedUp(world, state, door.id, CONFIG)).toBe(false)
  })

  it("is open at once when it is done, and the inn's for good", () => {
    const done = finished("kitchen")
    expect(isKitchenOpen(done, CONFIG)).toBe(true)
    expect(done.innOwns).toContain("kitchen")
    expect(done.kitchen?.menu).toHaveProperty("soup")
  })
})

describe("a boarded room as a project", () => {
  it("stays shut until it is done, and is worked on from the hallway", () => {
    for (const id of ROOMS) {
      const state = inn(id, READY)
      expect(stateOf(state, world)).toBe(state)
      expect(isClosed(world, state, id, CONFIG)).toBe(true)
      const at = placeOfWork(world, id, 0, CONFIG)!
      expect(roomAt(world, middleOf(at))).toBe(doorOf(world, id)!.to.room)
    }
  })

  it("is open at once when it is done, and filthy", () => {
    for (const id of ROOMS) {
      const done = finished(id)
      expect(isClosed(world, done, id, CONFIG)).toBe(false)
      expect(litterIn(world, done, id).length).toBeGreaterThan(0)
    }
  })
})

describe("shelves for the storeroom as a project", () => {
  it("are put up at the rack for them, and change nothing else of the inn", () => {
    const before = inn("shelves", READY)
    const { stages } = CONFIG.projects.shelves
    for (const stage of stages.keys()) {
      const at = placeOfWork(world, "shelves", stage, CONFIG)
      expect(at).toMatchObject({ kind: "shelves" })
    }
    const done = finished("shelves")
    for (const each of ["closedRooms", "reopensOn", "innOwns"] as const)
      expect(done[each]).toEqual(before[each])
    const { shelves: _, ...others } = before.projects!
    void _
    expect(done.projects).toEqual(others)
  })
})

describe("the barrel as a project", () => {
  it("is worked on where its tap is, and changes nothing else of the inn", () => {
    const before = inn("barrel", READY)
    for (const stage of CONFIG.projects.barrel.stages.keys())
      expect(placeOfWork(world, "barrel", stage, CONFIG)).toMatchObject({
        kind: "barrel",
      })
    const done = finished("barrel")
    for (const each of ["closedRooms", "reopensOn", "innOwns"] as const)
      expect(done[each]).toEqual(before[each])
    expect(done.projects!.barrel).toBeUndefined()
  })
})

describe("the scrubber as a project", () => {
  it("is there from the first, and worked on where it stands", () => {
    const state = inn("scrubber", READY)
    expect(ALL).toContain("scrubber")
    expect(stateOf(state, world)).toBe(state)
    const { stages } = CONFIG.projects.scrubber
    for (const stage of stages.keys()) {
      const { x, y } = placeOfWork(world, "scrubber", stage, CONFIG)!
      const pieces = Object.values(world.rooms).flatMap(
        ({ furniture }) => furniture,
      )
      const at = pieces.find((each) => each.x === x && each.y === y)
      expect(at?.kind).toBe("scrubber")
    }
  })

  it("isn't there in an inn without one", () => {
    const { rooms } = world
    const without = Object.fromEntries(
      Object.entries(rooms).map(([id, room]) => [
        id,
        {
          ...room,
          furniture: room.furniture.filter(({ kind }) => kind !== "scrubber"),
        },
      ]),
    )
    expect(projectsAtFirst({ ...world, rooms: without })).not.toContain(
      "scrubber",
    )
  })

  it("opens nothing once all of it is done, and shuts nothing before", () => {
    const { closedRooms, reopensOn } = inn("scrubber", READY)
    const done = finished("scrubber")
    expect(done.closedRooms).toEqual(closedRooms)
    expect(done.reopensOn).toEqual(reopensOn)
  })
})

describe("the shop", () => {
  const evening = (state: GameState) => {
    const [ann] = state.players
    return waresFor(world, state, { ...ann, inBed: TODAY }, CONFIG).map(
      ({ id }) => id,
    )
  }

  it("doesn't sell what is built by hand, and does so where nothing is", () => {
    const usual: GameState = {
      ...emptyInn(TODAY, 12 * HOUR),
      closedRooms: [...ROOMS],
      players: [{ id: "ann", place: beside("room-4") }],
    }
    const built = inn("kitchen", READY)
    expect(evening(usual)).toContain("kitchen")
    expect(nextRepair(world, usual, CONFIG)?.room).toBe(ROOMS[0])
    expect(evening(built)).not.toContain("kitchen")
    expect(nextRepair(world, built, CONFIG)).toBeNull()
  })

  it("has no more to sell for the kitchen before that is built", () => {
    const wares = waresFor(
      world,
      inn("kitchen", READY),
      { ...inn("kitchen", READY).players[0], inBed: TODAY },
      CONFIG,
    )
    expect(wares.some(({ kind }) => kind === "menu")).toBe(false)
  })
})

describe("the check of a state", () => {
  it("refuses projects that can't be", () => {
    const right = inn("kitchen", READY)
    const { stages } = CONFIG.projects.kitchen
    const wrong: readonly Partial<GameState>[] = [
      ...[
        { stage: stages.length, work: 0 },
        { stage: 0, work: 5 },
        { stage: 0, work: 0, ready: true, paid: true } as const,
        { stage: 0, work: stages[0].workSteps, paid: true } as const,
      ].map((kitchen) => ({ projects: { ...right.projects, kitchen } })),
      { innOwns: ["kitchen"], kitchen: { opensOn: 1 } },
      { closedRooms: [] },
      { reopensOn: { "room-4": TODAY + 1 } },
    ]
    expect(stateOf(right, world)).toBe(right)
    for (const change of wrong)
      expect(stateOf({ ...right, ...change }, world)).toBeNull()
  })
})

it("has nothing to cook with in a kitchen that is still to be built", () => {
  const inn = withProjects(world, emptyInn(TODAY, 12 * HOUR), ["kitchen"])
  expect(kitchenTapsIn(world, inn, world.kitchen!, "ann", CONFIG)).toEqual([])
})
