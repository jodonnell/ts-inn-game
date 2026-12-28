import { UNITS_PER_TILE } from "@/src/shared/sim/pace"
import { dayOf, timeAfter } from "./clock"
import { CONFIG, type Config } from "./config"
import type { Material, ProjectId, StagePlan } from "./config/projects"
import { doorOf } from "./doors"
import type { Job, Work } from "./jobs"
import { menuWith } from "./menu"
import type { GameState, Project } from "./state"
import { middleOf, roomAt, type Rect, type RoomMap, type World } from "./world"

/*
 * What is built by hand, stage after stage, in place of being bought: the kitchen, the
 * rooms that are boarded up, a wing, and shelves for the storeroom, a rain barrel and a better
 * scrubber, which are at a piece of furniture. Only an inn with a town around it has any. Once the
 * way into the wing is cleared the inn has it, see wings.ts, and once there is light in its
 * hallway each of its rooms is there to be built. What a stage takes
 * comes from there, so the inn is told whether it is at hand, by `ready`, and says that it is
 * used up, by `paid`: see projects.ts in src/game/sim.
 */

export type { Material, ProjectId }

export const PROJECT_IDS = Object.keys(CONFIG.projects) as readonly ProjectId[]

/** Those that are at a piece of furniture of this name, wherever that stands, and open nothing. */
const FITTINGS = [
  "shelves",
  "barrel",
  "scrubber",
] as const satisfies readonly ProjectId[]

export const isFitting = (id: ProjectId): boolean =>
  FITTINGS.some((each) => each === id)

const pieceIn = (rooms: readonly RoomMap[], name: string) =>
  rooms
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === name) ?? null

/** Those that an inn like this can have before any is done: not the rooms of a later wing. */
export const projectsAtFirst = ({
  rooms,
  guestRooms,
  wings = {},
}: Pick<World, "guestRooms" | "rooms" | "wings">): readonly ProjectId[] =>
  PROJECT_IDS.filter(
    (id) =>
      id === "kitchen" ||
      (isFitting(id) && pieceIn(Object.values(rooms), id) !== null) ||
      Object.hasOwn(guestRooms, id) ||
      Object.hasOwn(wings, id),
  )

type Projects = NonNullable<GameState["projects"]>
type Has = Pick<GameState, "projects">

/** The stage of this number, or undefined past the last. */
export const stageOf = (
  id: ProjectId,
  stage: number,
  { projects }: Config,
): StagePlan | undefined => projects[id].stages[stage]

/** All that aren't done, each with its id. */
export const projectsOf = ({
  projects = {},
}: Has): readonly (readonly [ProjectId, Project])[] =>
  Object.entries(projects) as [ProjectId, Project][]

export const isProject = ({ projects }: Has, id: string): boolean =>
  projects !== undefined && Object.hasOwn(projects, id)

/** The id of the job that working on it is. */
export const projectJobOf = (id: ProjectId) => `project-${id}`

/** On the floor below the first lamp in the hallway of a wing, once there is that hallway */
const belowLampOf = (world: World, wing: string): Rect | null => {
  const hallway = world.rooms[world.wings?.[wing]?.hallway ?? ""]
  const lamp = hallway?.lamps[0]
  if (!lamp) return null
  const [width, height] = [UNITS_PER_TILE, UNITS_PER_TILE / 2]
  return { x: lamp.x - width / 2, y: lamp.y, width, height }
}

/** Whether this room is the hallway of a wing that has no light yet. */
export const isUnlit = (
  { wings = {} }: Pick<World, "wings">,
  state: Has & Pick<GameState, "wings">,
  room: string,
): boolean =>
  projectsOf(state).some(
    ([id]) => wings[id]?.hallway === room && state.wings?.[id]?.isOpen,
  )

/** Where a stage is worked on, or null if the inn has no such place. */
export const placeOfWork = (
  world: World,
  id: ProjectId,
  stage: number,
  config: Config,
): Rect | null => {
  const at = stageOf(id, stage, config)?.at
  if (at === undefined) return null
  if (at === "site") return world.wings?.[id]?.site ?? null
  if (at === "lamp") return belowLampOf(world, id)
  if (isFitting(id)) return pieceIn(Object.values(world.rooms), at)
  if (at !== "door") {
    const kitchen = world.rooms[world.kitchen ?? ""]
    return kitchen ? pieceIn([kitchen], at) : null
  }
  const door = doorOf(world, id)
  // As it is in the room that it is seen from
  const outer = door && world.rooms[door.to.room]
  return outer?.doors.find((each) => each.id === door!.id) ?? null
}

/** What can be worked on in a room of what is to be built. */
export const projectJobsIn = (
  world: World,
  state: Has,
  room: string,
  config: Config,
): Job[] => {
  if (!state.projects) return []
  return projectsOf(state).flatMap(([id, { stage, work, ready, paid }]) => {
    if (!ready && !paid) return []
    const place = placeOfWork(world, id, stage, config)
    if (!place || roomAt(world, middleOf(place)) !== room) return []
    const { x, y, width, height } = place
    const { workSteps } = stageOf(id, stage, config)!
    return [
      {
        ...{ x, y, width, height, id: projectJobOf(id) },
        ...{ type: "project" as const, workSteps, work },
      },
    ]
  })
}

/** An inn in which all of these are still to be built. */
export const withProjects = <T extends GameState>(
  { guestRooms }: Pick<World, "guestRooms">,
  state: T,
  ids: readonly ProjectId[],
): T => {
  const toBuild = (id: string) => ids.some((each) => each === id)
  return {
    ...state,
    projects: Object.fromEntries(ids.map((id) => [id, { stage: 0, work: 0 }])),
    closedRooms: Object.keys(guestRooms).filter(
      (room) => state.closedRooms.includes(room) || toBuild(room),
    ),
    ...(toBuild("kitchen") && {
      innOwns: state.innOwns.filter((each) => each !== "kitchen"),
      kitchen: null,
    }),
  }
}

type Built = Pick<
  GameState,
  "projects" | "innOwns" | "kitchen" | "reopensOn" | "wings"
>

/** The inn with what was built, from this day on. */
const withBuilt = (
  { wings = {} }: Pick<World, "wings">,
  state: Built,
  id: ProjectId,
  today: number,
  { builtKitchenCooks }: Config,
): Built => {
  if (Object.hasOwn(wings, id)) {
    const rooms = wings[id].guestRooms.map((room) => [
      room,
      { stage: 0, work: 0 },
    ])
    return {
      ...state,
      projects: { ...state.projects, ...Object.fromEntries(rooms) },
    }
  }
  // What these do is up to the game on top: see src/game/sim.
  if (isFitting(id)) return state
  if (id !== "kitchen")
    return { ...state, reopensOn: { ...state.reopensOn, [id]: today } }
  const menu = menuWith(builtKitchenCooks, today)
  return {
    ...state,
    innOwns: [...state.innOwns, "kitchen"],
    kitchen: { opensOn: today, menu },
  }
}

/** The same once a stage is done that isn't the last: a wing is there once one can get in. */
const withStage = (
  { wings = {} }: Pick<World, "wings">,
  state: Built,
  id: ProjectId,
  stage: number,
  today: number,
): Built => ({
  ...state,
  projects: { ...state.projects, [id]: { stage, work: 0 } },
  ...(Object.hasOwn(wings, id) &&
    stage === 1 && {
      wings: { ...state.wings, [id]: { opensOn: today } },
    }),
})

/** What there is to build after a step in which this was worked on. None of the work is lost. */
export const stepProjects = (
  world: Pick<World, "wings">,
  state: GameState,
  worked: readonly Work[],
  config: Config,
): Partial<GameState> => {
  if (!state.projects || worked.length === 0) return {}
  const { projects, innOwns, kitchen, reopensOn, wings } = state
  const today = dayOf(timeAfter(state, config), config)
  let now: Built = {
    ...{ projects, innOwns, kitchen, reopensOn },
    ...(wings && { wings }),
  }
  for (const [id, project] of projectsOf(state)) {
    const job = projectJobOf(id)
    const more = worked.reduce(
      (sum, each) => sum + (each.job === job ? each.work : 0),
      0,
    )
    if (more === 0) continue
    const { stage } = project
    const { [id]: _, ...others } = now.projects as Projects
    void _
    const work = project.work + more
    const isDone = work >= stageOf(id, stage, config)!.workSteps
    if (isDone) {
      now = stageOf(id, stage + 1, config)
        ? withStage(world, now, id, stage + 1, today)
        : withBuilt(world, { ...now, projects: others }, id, today, config)
      continue
    }
    const next: Project = { stage, work, paid: true }
    now = { ...now, projects: { ...now.projects, [id]: next } }
  }
  return now
}
