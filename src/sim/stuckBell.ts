import { CONFIG, type Config } from "./config"
import type { Work } from "./jobs"
import type { GameState, Guest, StuckBell } from "./state"
import { roomAt, type Rect, type World } from "./world"

/*
 * On some later days the bell of the desk sticks, and rings on and on. Whoever holds it
 * still for long enough frees it. That takes several goes: each that was held to its end
 * stays, and one that was let go of is lost. Nobody holds it still while they walk, or
 * talk to a guest. Left alone, it comes loose by itself in the end.
 */

/** The id of the job that it is. */
export const STUCK_BELL = "stuck-bell"

/** How wide what is held of it is, as a share of a tile. */
const WIDTH = 0.25

/** Where the bell stands on the desk, if there is one. */
export const bellAreaOf = (
  world: World,
  { unitsPerTile }: Pick<Config, "unitsPerTile"> = CONFIG,
): Rect | undefined => {
  const { scenery } = world.rooms[roomAt(world, world.desk)]
  const bell = scenery.onTop.find(({ kind }) => kind === "bell")
  if (!bell) return undefined
  const width = WIDTH * unitsPerTile
  return {
    ...{ x: bell.x - width / 2, y: bell.y - width / 2 },
    ...{ width, height: width },
  }
}

/** The state with the bell stuck from now on. Stuck already, it stays as it is. */
export const stickBell = <T extends Pick<GameState, "step" | "bell">>(
  state: T,
): T => (state.bell ? state : { ...state, bell: { since: state.step } })

/** How many steps of holding free it. */
export const stepsToFree = ({ stuckBell }: Config): number =>
  stuckBell.goes * stuckBell.goSteps

/** The bell at the end of a step, given what was worked on in it. */
export const stepStuckBell = (
  { step, bell }: Pick<GameState, "step" | "bell">,
  worked: readonly Work[],
  config: Config,
): StuckBell | null => {
  if (!bell) return null
  const { goSteps, lasts } = config.stuckBell
  const { since, work: before = 0 } = bell
  if (step >= since + lasts) return null
  const done = worked
    .filter(({ job }) => job === STUCK_BELL)
    .reduce((sum, each) => sum + each.work, 0)
  const work = done > 0 ? before + done : before - (before % goSteps)
  if (work >= stepsToFree(config)) return null
  if (work === before) return bell
  return work > 0 ? { since, work } : { since }
}

/** How many times over hearing it has cost a guest something by now. */
export const bellCostsOf = (
  { bellSteps = 0 }: Pick<Guest, "bellSteps">,
  { stuckBell }: Config,
): number => stuckBell.annoysAfter.filter((steps) => bellSteps >= steps).length
