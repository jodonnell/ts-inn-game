import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorTowards } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { litterIn } from "@/src/sim/litter"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import {
  isUnlit,
  placeOfWork,
  projectsAtFirst,
  stageOf,
  withProjects,
  type ProjectId,
} from "@/src/sim/projects"
import { nextRepair } from "@/src/sim/repairs"
import { innWorld as world } from "@/src/sim/rooms"
import { nextWing, waresFor } from "@/src/sim/shop"
import type { GameState, Project } from "@/src/sim/state"
import { worldOf } from "@/src/sim/wings"
import { isStuck } from "@/src/sim/walking"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { HOLD, PRESS } from "./states"

/*
 * A wing that is won back by hand rather than bought, in an inn with a town around it: its way
 * in, the light in its hallway, and then room after room. See projects.ts and wings.ts.
 */

const TODAY = 2
const WING = "east-wing"
const wing = world.wings![WING]
const LOBBY = roomAt(world, world.desk)

const step = (state: GameState, inputs = {}): GameState => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}

/** Where somebody can stand to work on something, in the room that it is worked on from. */
const beside = (state: GameState, id: ProjectId): Place => {
  const inn = worldOf(world, state)
  const { stage } = state.projects![id]
  const place = placeOfWork(inn, id, stage, CONFIG)!
  const { x, y } = middleOf(place)
  const off = CONFIG.playerHalfSize + 1
  const all = [
    { x, y: place.y + place.height + off },
    { x, y: place.y - off },
    { x: place.x - off, y },
  ].map((each) => ({ x: Math.round(each.x), y: Math.round(each.y) }))
  return all.find((each) => {
    const room = findRoom(inn, each)
    const isIn = room === LOBBY || room === wing.hallway
    return isIn && !isStuck(each, inn.rooms[room], CONFIG)
  })!
}

const start = (players: readonly string[] = ["ann"]): GameState => {
  const state = withProjects(
    world,
    emptyInn(TODAY, 12 * HOUR),
    projectsAtFirst(world),
  )
  const place = beside(state, WING)
  return { ...state, players: players.map((id) => ({ id, place })) }
}

/** With this at one of its stages, and everybody beside it. */
const at = (state: GameState, id: ProjectId, project: Project): GameState => {
  const next = { ...state, projects: { ...state.projects, [id]: project } }
  const place = beside(next, id)
  return { ...next, players: next.players.map((each) => ({ ...each, place })) }
}

/** Once the stage that this is at is done, but for a moment's work. */
const staged = (state: GameState, id: ProjectId): GameState => {
  const { stage } = state.projects![id]
  const { workSteps } = stageOf(id, stage, CONFIG)!
  let now = at(state, id, { stage, work: workSteps - 1, paid: true })
  const isAtIt = () => now.projects![id]?.stage === stage
  for (let i = 0; i < 20 && isAtIt(); i += 1)
    now = step(now, { ann: i === 0 ? PRESS : HOLD })
  expect(isAtIt()).toBe(false)
  return now
}
const built = (state: GameState, id: ProjectId): GameState => {
  let now = state
  while (now.projects![id]) now = staged(now, id)
  return now
}

const cleared = staged(start(), WING)
const lit = built(cleared, WING)

describe("a wing that is still to be won back", () => {
  it("is boarded up off the lobby from the first, and can be worked on there", () => {
    const state = at(start(), WING, { stage: 0, work: 0, ready: true })
    expect(stateOf(state, world)).toBe(state)
    expect(worldOf(world, state)).toBe(world)
    const { hold } = interactionsOf(world, state, state.players[0], CONFIG)
    expect(hold?.type).toBe("project")
    expect(findRoom(world, state.players[0].place)).toBe(LOBBY)
  })

  it("isn't sold, nor is any floor above it, whatever the day", () => {
    for (const state of [start(), cleared, lit]) {
      const inn = worldOf(world, state)
      expect(nextWing(inn, state)).toBeNull()
      expect(nextRepair(inn, state, CONFIG)).toBeNull()
      const [ann] = state.players
      const evening = { ...ann, inBed: CONFIG.wing.firstEvening + 1 }
      const kinds = waresFor(inn, state, evening, CONFIG).map(
        ({ kind }) => kind,
      )
      expect(kinds).not.toContain("wing")
      expect(kinds).not.toContain("repair")
    }
  })
})

describe("a wing whose way in is cleared", () => {
  const inn = worldOf(world, cleared)

  it("is there at once, with a door off the lobby, and all of its rooms boarded up", () => {
    expect(inn.rooms).toHaveProperty([wing.hallway])
    expect(doorTowards(inn, LOBBY, [wing.hallway])).not.toBeNull()
    for (const room of wing.guestRooms)
      expect(cleared.closedRooms).toContain(room)
    expect(cleared.mud).toEqual(start().mud)
  })

  it("has a hallway without light, which is worked on in there", () => {
    expect(isUnlit(inn, cleared, wing.hallway)).toBe(true)
    expect(isUnlit(inn, cleared, LOBBY)).toBe(false)
    const state = at(cleared, WING, { stage: 1, work: 0, ready: true })
    expect(findRoom(inn, state.players[0].place)).toBe(wing.hallway)
    const { hold } = interactionsOf(inn, state, state.players[0], CONFIG)
    expect(hold?.type).toBe("project")
  })

  it("has no room to work on before one can see there", () => {
    for (const room of wing.guestRooms)
      expect(cleared.projects).not.toHaveProperty([room])
    for (const room of wing.guestRooms)
      expect(lit.projects).toHaveProperty([room])
    expect(isUnlit(worldOf(world, lit), lit, wing.hallway)).toBe(false)
  })
})

describe("the rooms of a wing", () => {
  it("are opened one by one, in any order, each filthy as it opens", () => {
    const before = roomsToGiveIn(worldOf(world, lit), lit)
    let state = lit
    const all = wing.guestRooms.toReversed() as ProjectId[]
    for (const [i, room] of all.entries()) {
      state = built(state, room)
      const inn = worldOf(world, state)
      const open = roomsToGiveIn(inn, state)
      expect(open.toSorted()).toEqual(
        [...before, ...all.slice(0, i + 1)].toSorted(),
      )
      expect(litterIn(inn, state, room).length).toBeGreaterThan(0)
    }
    expect(state.projects).not.toHaveProperty([WING])
  })

  it("can be worked on by two at once, each on their own", () => {
    const [one, other] = wing.guestRooms as ProjectId[]
    const both = built(staged(start(["ann", "bob"]), WING), WING)
    const ready: Project = { stage: 0, work: 0, ready: true }
    const begun = at(at(both, one, ready), other, ready)
    const places = { ann: beside(begun, one), bob: beside(begun, other) }
    let state: GameState = {
      ...begun,
      players: begun.players.map((each) => ({
        ...each,
        place: places[each.id as keyof typeof places],
      })),
    }
    for (let i = 0; i < 30; i += 1) {
      const input = i === 0 ? PRESS : HOLD
      state = step(state, { ann: input, bob: input })
    }
    expect(state.projects![one].work).toBeGreaterThan(0)
    expect(state.projects![other].work).toBe(state.projects![one].work)
  })
})

describe("the check of a state with such a wing", () => {
  it("refuses one that is open too early, or shut too late", () => {
    const { projects } = cleared
    const early = { ...cleared, projects: { [WING]: { stage: 0, work: 0 } } }
    expect(stateOf(early, world)).toBeNull()
    const [room] = wing.guestRooms
    const shut = {
      ...start(),
      projects: { ...start().projects, [WING]: { stage: 1, work: 0 } },
    }
    expect(projects).toHaveProperty([WING])
    expect(stateOf(shut, world)).toBeNull()
    const inDark = { ...projects, [room]: { stage: 0, work: 0 } }
    expect(stateOf({ ...cleared, projects: inDark }, world)).toBeNull()
  })
})
