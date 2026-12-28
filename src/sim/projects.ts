import { dayOf, timeAfter } from "./clock"
import { CONFIG, type Config } from "./config"
import type { Material, ProjectId, StagePlan } from "./config/projects"
import { doorOf } from "./doors"
import type { Job, Work } from "./jobs"
import { menuWith } from "./menu"
import type { GameState, Project } from "./state"
import { middleOf, roomAt, type Rect, type World } from "./world"

/*
 * What is built by hand, stage after stage, in place of being bought: the kitchen, and the
 * rooms that are boarded up. Only an inn with a town around it has any. What a stage takes
 * comes from there, so the inn is told whether it is at hand, by `ready`, and says that it is
 * used up, by `paid`: see projects.ts in src/game/sim.
 */

export type { Material, ProjectId }

export const PROJECT_IDS = Object.keys(CONFIG.projects) as readonly ProjectId[]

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

/** Where a stage is worked on, or null if the inn has no such place. */
export const placeOfWork = (
  world: World,
  id: ProjectId,
  stage: number,
  config: Config,
): Rect | null => {
  const at = stageOf(id, stage, config)?.at
  if (at === undefined) return null
  if (at !== "door")
    return (
      world.rooms[world.kitchen ?? ""]?.furniture.find(
        ({ kind }) => kind === at,
      ) ?? null
    )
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

type Built = Pick<GameState, "projects" | "innOwns" | "kitchen" | "reopensOn">

/** The inn with what was built, from this day on. */
const withBuilt = (
  state: Built,
  id: ProjectId,
  today: number,
  { builtKitchenCooks }: Config,
): Built => {
  if (id !== "kitchen")
    return { ...state, reopensOn: { ...state.reopensOn, [id]: today } }
  const menu = menuWith(builtKitchenCooks, today)
  return {
    ...state,
    innOwns: [...state.innOwns, "kitchen"],
    kitchen: { opensOn: today, menu },
  }
}

/** What there is to build after a step in which this was worked on. None of the work is lost. */
export const stepProjects = (
  state: GameState,
  worked: readonly Work[],
  config: Config,
): Partial<GameState> => {
  if (!state.projects || worked.length === 0) return {}
  const { innOwns, kitchen, reopensOn } = state
  let now: Built = { projects: state.projects, innOwns, kitchen, reopensOn }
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
    if (isDone && !stageOf(id, stage + 1, config)) {
      const today = dayOf(timeAfter(state, config), config)
      now = withBuilt({ ...now, projects: others }, id, today, config)
      continue
    }
    const next: Project = isDone
      ? { stage: stage + 1, work: 0 }
      : { stage, work, paid: true }
    now = { ...now, projects: { ...now.projects, [id]: next } }
  }
  return now
}
