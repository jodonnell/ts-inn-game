import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorTowards } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { litterIn } from "@/src/sim/litter"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { isUnlit, type ProjectId } from "@/src/sim/projects"
import { nextRepair } from "@/src/sim/repairs"
import { innWorld as world } from "@/src/sim/rooms"
import { nextWing, waresFor } from "@/src/sim/shop"
import type { GameState, Project } from "@/src/sim/state"
import { comingInn, worldOf } from "@/src/sim/wings"
import { findRoom } from "@/src/sim/world"
import {
  at,
  beside,
  built,
  cleared,
  lit,
  LOBBY,
  staged,
  start,
  step,
  WING,
  wing,
} from "./handWing"
import { HOLD, PRESS } from "./states"

/*
 * A wing that is won back by hand rather than bought, in an inn with a town around it: its way
 * in, the light in its hallway, and then room after room. See projects.ts and wings.ts.
 */

describe("a wing that is still to be won back", () => {
  it("is boarded up off the lobby from the first, and can be worked on there", () => {
    const state = at(start(), WING, { stage: 0, work: 0, ready: true })
    expect(stateOf(state, world)).toBe(state)
    expect(worldOf(world, state)).toBe(world)
    const { hold } = interactionsOf(world, state, state.players[0], CONFIG)
    expect(hold?.type).toBe("project")
    expect(findRoom(world, state.players[0].place)).toBe(LOBBY)
  })

  it("is got ready to be drawn once somebody has begun to clear its way in", () => {
    const begun = at(start(), WING, { stage: 0, work: 1, paid: true })
    expect(comingInn(world, start())).toBeUndefined()
    expect(comingInn(world, begun)).toBe(worldOf(world, cleared))
    expect(comingInn(world, cleared)).toBeUndefined()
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
    const openInDark = {
      ...{ ...cleared, reopensOn: { ...cleared.reopensOn, [room]: 0 } },
      closedRooms: cleared.closedRooms.filter((each) => each !== room),
    }
    expect(stateOf(openInDark, world)).toBeNull()
  })
})

it("has a first room for no more than a room that is boarded up takes", () => {
  const takenBy = (id: ProjectId) =>
    CONFIG.projects[id].stages
      .flatMap(({ takes }) => Object.values(takes))
      .reduce((sum, each) => sum + each, 0)
  const [first] = wing.guestRooms as readonly ProjectId[]
  expect(takenBy(WING) + takenBy(first)).toBeLessThanOrEqual(takenBy("room-4"))
})
