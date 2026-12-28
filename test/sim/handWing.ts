import { expect } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  placeOfWork,
  projectsAtFirst,
  stageOf,
  withProjects,
  type ProjectId,
} from "@/src/sim/projects"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Project } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { worldOf } from "@/src/sim/wings"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { HOLD, PRESS } from "./states"

/* An inn in which the wing is won back by hand, as far as that has come: see projects.ts. */

const TODAY = 2
export const WING = "east-wing"
export const wing = world.wings![WING]
export const LOBBY = roomAt(world, world.desk)

export const step = (state: GameState, inputs = {}): GameState => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}

/** Where somebody can stand to work on something, in the room that it is worked on from. */
export const beside = (state: GameState, id: ProjectId): Place => {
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

export const start = (players: readonly string[] = ["ann"]): GameState => {
  const state = withProjects(
    world,
    emptyInn(TODAY, 12 * HOUR),
    projectsAtFirst(world),
  )
  const place = beside(state, WING)
  return { ...state, players: players.map((id) => ({ id, place })) }
}

/** With this at one of its stages, and everybody beside it. */
export const at = (
  state: GameState,
  id: ProjectId,
  project: Project,
): GameState => {
  const next = { ...state, projects: { ...state.projects, [id]: project } }
  const place = beside(next, id)
  return { ...next, players: next.players.map((each) => ({ ...each, place })) }
}

/** Once the stage that this is at is done, but for a moment's work. */
export const staged = (state: GameState, id: ProjectId): GameState => {
  const { stage } = state.projects![id]
  const { workSteps } = stageOf(id, stage, CONFIG)!
  let now = at(state, id, { stage, work: workSteps - 1, paid: true })
  const isAtIt = () => now.projects![id]?.stage === stage
  for (let i = 0; i < 20 && isAtIt(); i += 1)
    now = step(now, { ann: i === 0 ? PRESS : HOLD })
  expect(isAtIt()).toBe(false)
  return now
}
export const built = (state: GameState, id: ProjectId): GameState => {
  let now = state
  while (now.projects![id]) now = staged(now, id)
  return now
}

export const cleared = staged(start(), WING)
export const lit = built(cleared, WING)
