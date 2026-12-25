import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { isFireLow, stoveIn } from "./fire"
import type { GameState, Smoke } from "./state"
import { frontDoorOf } from "./visitor"
import { roomAt, type Rect, type World } from "./world"

/*
 * The smoke that fills the lobby on a later day, as the chimney of its stove is blocked:
 * see laterEvents.ts for when. It gets thicker for as long as the fire burns, and goes out
 * by the front door while that is open. At the stove the fire is put out first, and then
 * the flue cleared, which is one job after the other. If nobody does so, the soot falls
 * down by itself in the end. What guests make of it is in smokedOut.ts.
 */

/** The id of the job that it is. */
export const FLUE = "flue"

type Smoky = Pick<GameState, "step" | "playFrom" | "fire" | "smoke">

/** Whether the chimney is blocked, so that nobody can put wood on the fire either. */
export const isFlueBlocked = ({ smoke }: Pick<GameState, "smoke">): boolean =>
  smoke?.work !== undefined

/** What is to be done at the stove about it, and in how many steps. */
export const flueJob = (
  state: Smoky,
  config: Config,
): Readonly<{ type: "douse" | "flue"; workSteps: number }> =>
  isFireLow(state, config)
    ? { type: "flue", workSteps: config.smoke.clears }
    : { type: "douse", workSteps: config.smoke.douses }

/** The stove of the lobby, whose chimney it is, if there is a front door to air it by. */
export const smokingStove = (world: World): Rect | undefined =>
  frontDoorOf(world) && stoveIn(world.rooms[roomAt(world, world.desk)])

/** The state with the chimney blocked from now on, and a good fire under it. */
export const beginSmoke = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.smoke || !smokingStove(world)) return state
  const fed = Math.floor(timeOf(state, config))
  return {
    ...state,
    fire: { fed, work: 0 },
    smoke: { since: state.step, thick: 0, work: 0 },
  }
}

/** The fire and the flue after a step, by how much work was done on them. */
const workedOn = (
  state: Smoky,
  smoke: Smoke,
  done: number,
  config: Config,
): Pick<GameState, "fire"> & Readonly<{ work?: number }> => {
  const { step, fire } = state
  const isOver = step - smoke.since >= stepsIn(config.smoke.lasts, config)
  if (smoke.work === undefined || isOver) return { fire }
  const work = done > 0 ? smoke.work + done : Math.max(0, smoke.work - 1)
  const { type, workSteps } = flueJob(state, config)
  if (work < workSteps) return { fire, work }
  if (type === "flue") return { fire }
  const burnedDown = Math.floor(timeOf(state, config)) - config.fire.lasts
  return { fire: { fed: Math.max(0, burnedDown), work: 0 }, work: 0 }
}

/** The smoke and the fire at the end of a step, given what was worked on. */
export const stepSmoke = (
  world: World,
  state: Smoky & Pick<GameState, "doors">,
  worked: readonly Readonly<{ job: string; work: number }>[],
  config: Config,
): Pick<GameState, "smoke" | "fire"> => {
  const { smoke, doors } = state
  if (!smoke) return { smoke, fire: state.fire }
  const done = worked.reduce(
    (sum, { job, work }) => (job === FLUE ? sum + work : sum),
    0,
  )
  const { fire, work } = workedOn(state, smoke, done, config)
  const { most, rises, airs, draws, settles } = config.smoke
  const isBlocked = work !== undefined
  const door = frontDoorOf(world)
  const thick =
    smoke.thick +
    (isBlocked && !isFireLow({ ...state, fire }, config) ? rises : 0) -
    (door && doors[door.id] ? airs : 0) -
    (isBlocked ? settles : draws)
  if (!isBlocked && thick <= 0) return { smoke: null, fire }
  return {
    fire,
    smoke: {
      ...{ since: smoke.since, thick: Math.min(most, Math.max(0, thick)) },
      ...(isBlocked && { work }),
    },
  }
}
