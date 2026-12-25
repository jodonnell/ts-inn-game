import { minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import { canShoutFromRoom } from "./outage"
import { mostRubbishIn } from "./rubbishMouse"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * The evening before a mouse comes for the rubbish, see rubbishMouse.ts, the guest to whom
 * it would come hears something in theirs, and says so now and then. So players can take
 * it out before they go to bed.
 */

/** Whether it is time in this step for somebody to say it. */
const isTurn = (state: GameState, config: Config): boolean => {
  const { rubbishAt } = state.troubles
  const { from, every } = config.troubles.rubbishMouse.rustles
  const now = timeOf(state, config)
  if (rubbishAt === undefined || now >= rubbishAt) return false
  const { step, playFrom } = state
  const turnAt = (time: number) =>
    Math.floor((minutesIntoDay(time, config) - from) / every)
  const turn = turnAt(now)
  return (
    turn >= 0 && turn > turnAt(timeOf({ step: step - 1, playFrom }, config))
  )
}

/** The guests at the end of a step, one of whom may say it. */
export const stepRustling = (
  world: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = state
  const room = isTurn(state, config)
    ? mostRubbishIn(world, state, config)
    : null
  return shared(
    guests,
    guests.map((guest): Guest => {
      const now = withoutSaid(guest, ["binRustles"], step, config)
      return room !== null &&
        guest.room === room &&
        canShoutFromRoom(world, state, now, config)
        ? { ...now, says: { line: "binRustles", since: step } }
        : now
    }),
  )
}
