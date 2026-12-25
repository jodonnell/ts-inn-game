import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isInDoorway } from "./doors"
import type { GameState } from "./state"
import { canWed, doorsForParty, paysAt } from "./weddingParty"
import type { World } from "./world"

/*
 * A small wedding in the lobby, on some later days: see troubles.ts. In the morning somebody
 * pays for it up front. What it does to the inn is here, and who is there for it, where they
 * are and what they say is in weddingParty.ts.
 */

/** The state with somebody on their way in to ask for one, if the inn has a place for it. */
export const askForWedding = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!canWed(world) || state.wedding) return state
  const day = dayOf(timeOf(state, config), config)
  const { hour, guests } = config.wedding
  return {
    ...state,
    wedding: {
      booked: state.step,
      hour: day * MINUTES_PER_DAY + hour,
      seats: Array.from({ length: guests }, () => null),
    },
  }
}

/** The doors with those open that they go through, and shut again after the last. */
const doorsAfter = (
  world: World,
  state: GameState,
  config: Config,
): GameState["doors"] => {
  const [before, now] = [state.step - 1, state.step].map((step) =>
    doorsForParty(world, { ...state, step }, config),
  )
  const doors = Object.values(world.rooms).flatMap((room) => room.doors)
  const shut = before.filter(
    (id) =>
      !now.includes(id) &&
      // Nobody is shut in it.
      !isInDoorway(
        doors.find((door) => door.id === id)!,
        state,
        config,
      ),
  )
  const changed = [
    ...now.map((id) => [id, true] as const),
    ...shut.map((id) => [id, false] as const),
  ].filter(([id, isOpen]) => state.doors[id] !== isOpen)
  return changed.length === 0
    ? state.doors
    : { ...state.doors, ...Object.fromEntries(changed) }
}

/** What a wedding changes in a step. */
export const stepWedding = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
  const { wedding, step, fees = 0 } = state
  if (!wedding) return {}
  const doors = doorsAfter(world, state, config)
  return {
    ...(doors !== state.doors && { doors }),
    ...(step === paysAt(world, wedding, config) && {
      fees: fees + config.wedding.fee,
    }),
  }
}
