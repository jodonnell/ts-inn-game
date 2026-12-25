import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { bringBackGoose, isLooseGoose } from "./goose"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { frontDoorOf } from "./visitor"
import { isAtFrontDoor } from "./wind"
import type { World } from "./world"

/*
 * The goose of the first day comes back on some later days, see troubles.ts. From some time
 * on it is out there in the street, and comes in once the front door has stood open
 * for an hour, for whoever it bit last: see goose.ts. On such a day guests don't shut that
 * door behind them, so players have to.
 */

/** Whether it is out there, and may still come in today. */
export const isGooseWaiting = (
  state: Pick<GameState, "step" | "playFrom" | "troubles" | "goose">,
  config: Config,
): boolean => {
  const { goose } = state.troubles
  const now = timeOf(state, config)
  return (
    goose !== undefined &&
    !isLooseGoose(state.goose) &&
    now >= goose.from &&
    now % MINUTES_PER_DAY < config.goose.leavesAt
  )
}

/** The guests, of whom those on their way through the front door leave it open. */
const leavingItOpen = (
  world: World,
  { guests }: GameState,
): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest): Guest => {
      const { through } = guest
      if (!through?.shut || !isAtFrontDoor(world, guest)) return guest
      return { ...guest, through: { ...through, shut: false } }
    }),
  )

/** The state at the end of a step, in which it may come back. */
export const stepGooseReturns = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { troubles, step, doors } = state
  const { goose, ...others } = troubles
  const door = frontDoorOf(world)?.id
  if (!goose || door === undefined) return state
  if (!isGooseWaiting(state, config)) return state
  const waits = { ...state, guests: leavingItOpen(world, state) }
  const { from, openSince } = goose
  if (!doors[door])
    return openSince === undefined
      ? waits
      : { ...waits, troubles: { ...others, goose: { from } } }
  if (openSince === undefined)
    return {
      ...waits,
      troubles: { ...others, goose: { from, openSince: step } },
    }
  const { comesAfter } = config.troubles.goose
  if (step - openSince < stepsIn(comesAfter, config)) return waits
  return bringBackGoose(world, { ...waits, troubles: others }, config)
}
