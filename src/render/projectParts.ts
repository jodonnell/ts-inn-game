import type { Config } from "@/src/sim/config"
import { isProject, stageOf, type ProjectId } from "@/src/sim/projects"
import type { GameState, Project } from "@/src/sim/state"

/* How far something that is being built is seen to be. */

/** Into how many parts the work of a stage is seen to go. */
export const PARTS = 3
/** Which of them is worked on, from 1, or 0 before anything was used for it. */
export const partOf = (
  id: ProjectId,
  { stage, work, paid }: Project,
  config: Config,
) => {
  const { workSteps } = stageOf(id, stage, config)!
  return paid ? 1 + Math.floor((PARTS * work) / workSteps) : 0
}

/** How many of the boards on its door are left, of so many. */
export const boardsLeft = (
  state: Pick<GameState, "projects">,
  room: string,
  many: number,
  config: Config,
): number => {
  if (!isProject(state, room)) return many
  const project = state.projects![room]
  if (project.stage > 0) return 0
  const isOff = Math.max(0, partOf(room as ProjectId, project, config) - 1)
  return Math.max(0, many - isOff)
}
