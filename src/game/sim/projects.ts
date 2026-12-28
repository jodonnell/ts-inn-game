import type { Inputs } from "@/src/shared/sim/input"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Config } from "@/src/sim/config"
import {
  projectsAtFirst,
  projectsOf,
  stageOf,
  withProjects,
  type Material,
  type ProjectId,
} from "@/src/sim/projects"
import type { World } from "@/src/sim/world"
import type { Project } from "@/src/sim/state"
import { withBarrel } from "./barrel"
import type { Town, WholeState } from "./state"
import { innHas, takenOut } from "./storeroom"

/*
 * What is built at the inn with what was brought home. How it is worked on is a matter of the
 * inn: see projects.ts in src/sim. Here it is told whether all that a stage takes is there,
 * and what it has used is taken out of the storeroom, which has the shelves as they are done, as the inn has the barrel: see barrel.ts.
 */

/** What of a material a stage takes, and how much of that there is. */
export type Need = Readonly<{ what: Material; takes: number; has: number }>

type Storeroom = Pick<Town, "stock" | "chest">

/** All that a stage takes, whether it is there or not. */
export const needsOf = (
  town: Storeroom,
  id: ProjectId,
  stage: number,
  config: Config,
): readonly Need[] =>
  Object.entries(stageOf(id, stage, config)?.takes ?? {}).map(
    ([key, takes]) => {
      const what = key as Material
      return { what, takes, has: innHas(town, what) }
    },
  )

const isAllThere = (needs: readonly Need[]) =>
  needs.every(({ takes, has }) => has >= takes)

/** What is to be built, each told whether what its stage takes is at hand. */
const withReady = (state: WholeState, config: Config): WholeState => {
  const { town, projects } = state
  if (!town || !projects) return state
  let next = projects
  for (const [id, project] of projectsOf(state)) {
    const { stage, ready: was = false, ...rest } = project
    const ready = !project.paid && isAllThere(needsOf(town, id, stage, config))
    if (ready === was) continue
    const told: Project = { ...rest, stage, ...(ready && { ready }) }
    next = { ...next, [id]: told }
  }
  return next === projects ? state : { ...state, projects: next }
}

/** The town without what a stage takes, or null if it isn't all there. */
const without = (
  town: Town,
  id: ProjectId,
  stage: number,
  config: Config,
): Town | null =>
  needsOf(town, id, stage, config)
    .flatMap(({ what, takes }) => Array.from({ length: takes }, () => what))
    .reduce<Town | null>((left, what) => left && takenOut(left, what), town)

/**
 * The state once what was begun in a step is taken out of the storeroom. If two were, and there
 * is only enough for one, the other isn't begun.
 */
const withUsed = (
  before: WholeState,
  after: WholeState,
  config: Config,
): WholeState => {
  if (!after.projects || after.projects === before.projects) return after
  return projectsOf(after).reduce<WholeState>((now, [id, project]) => {
    const was = before.projects?.[id]
    if (!project.paid || !was || was.paid) return now
    const town = without(now.town!, id, project.stage, config)
    if (town) return { ...now, town }
    return { ...now, projects: { ...now.projects, [id]: was } }
  }, after)
}

/** The state in which the chest has all shelves that were put up in a step. */
const withShelves = (before: WholeState, after: WholeState): WholeState => {
  const was = before.projects?.shelves
  const now = after.projects?.shelves
  if (!after.town || !was || now?.stage === was.stage) return after
  return { ...after, town: { ...after.town, shelves: was.stage + 1 } }
}

/** Whether there is one of these at the inn or in a backpack. */
export const isAnywhere = (town: Town, what: LootId): boolean =>
  innHas(town, what) > 0 ||
  Object.values(town.packs).some((pack) => whatIn(pack).includes(what))

/**
 * Whether something is still to be built in, and is neither at the inn nor in any backpack or
 * suitcase. What there is only one of then lies out there again.
 */
export const isLostAndNeeded = (
  { town, projects }: WholeState,
  what: LootId,
  config: Config,
): boolean => {
  if (!town) return false
  const isNeeded = projectsOf({ projects }).some(([id, { stage, paid }]) =>
    config.projects[id].stages
      .slice(paid ? stage + 1 : stage)
      .some(({ takes }) => Object.hasOwn(takes, what)),
  )
  const isInBag = town.bags.some((bag) => bag.what.includes(what))
  return isNeeded && !isInBag && !isAnywhere(town, what)
}

type Inn = (state: WholeState, inputs: Inputs, config: Config) => WholeState

/** The inn, in which what is built is built with what the storeroom has. */
export const building =
  (inn: Inn): Inn =>
  (state, inputs, config) => {
    const before = withReady(state, config)
    const after = withUsed(before, inn(before, inputs, config), config)
    return withBarrel(before, withShelves(before, after))
  }

/**
 * An inn in which all of it is still to be built, or all but the kitchen. Nobody has slept in a
 * room that is boarded up.
 */
export const withWorkToDo = (
  world: World,
  state: WholeState,
  hasKitchen: boolean,
): WholeState => {
  const ids = projectsAtFirst(world).filter(
    (id) => id !== "kitchen" || !hasKitchen,
  )
  const isShut = (room: string | null) => ids.some((id) => id === room)
  const gone = state.guests.filter(({ room }) => isShut(room))
  return {
    ...withProjects(world, state, ids),
    guests: state.guests.filter((each) => !gone.includes(each)),
    keys: Object.fromEntries(
      Object.entries(state.keys).map(([room, holder]) => [
        room,
        isShut(room) ? ("rack" as const) : holder,
      ]),
    ),
  }
}
