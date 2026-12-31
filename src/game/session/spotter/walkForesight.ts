import { FLYING } from "@/src/game/sim/spotter/input"
import { isFlying } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { foreseenFrame } from "@/src/outside/combat/session/foresight"
import type { Answer } from "@/src/shared/net/messages"
import type { Foresight, Sent } from "@/src/shared/session/rules"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { foreseeDrone } from "./droneForesight"

/** No answer is waited for over more steps than these. */
const MOST_KEPT = 200

/**
 * Shows who has joined at once what they do on foot, in the diner or out there: their window
 * goes on by the rules from the last answer, with the inputs that it hasn't used yet.
 */
const foreseeWalk = (
  first: Answer<SpotterState>,
  id: string,
): Foresight<SpotterState> => {
  let current = first.state
  let previous = current
  /** The last input that the answer has used. */
  let last: PlayerInput = NO_INPUT
  let unused: readonly Sent[] = []
  // Who flies has nothing of this shown, and it would be much to work out.
  const goOn = (state: SpotterState, input: PlayerInput) =>
    isFlying(state, id) ? state : tickSpotter(state, { [id]: input })
  return {
    step(sent) {
      previous = current
      if (!sent) return
      unused = [...unused, sent].slice(-MOST_KEPT)
      current = goOn(current, sent.input)
    },
    receive({ state, used }) {
      last = unused.find(({ number }) => number === used.input)?.input ?? last
      unused = unused.filter(({ number }) => number > used.input)
      let { ahead } = used
      let next = state
      let before = state
      for (const { input } of unused) {
        // The other window has gone on by itself already as it is in this one.
        if (ahead > 0 && FLYING.goesOn(last, input)) ahead -= 1
        else {
          ahead = 0
          before = next
          next = goOn(next, input)
        }
      }
      previous = before
      current = next
    },
    seen: () => current,
    frame(came, alpha) {
      const frame = foreseenFrame({ previous, current }, came, id, alpha)
      if (!frame) return came
      // The drone is the friend's too.
      const { drone } = came.current.hunt
      const now = frame.current
      return { ...frame, current: { ...now, hunt: { ...now.hunt, drone } } }
    },
  }
}

/** Shows who has joined at once what they do: on foot, or with the drone while the other is out. */
export const foreseeRound = (
  first: Answer<SpotterState>,
  id: string,
): Foresight<SpotterState> => {
  let drone = foreseeDrone(first)
  let flies = isFlying(first.state, id)
  const walk = foreseeWalk(first, id)
  const by = (state: SpotterState) => (isFlying(state, id) ? drone : walk)
  return {
    step(sent) {
      if (flies) drone.step(sent)
      walk.step(sent)
    },
    receive(answer) {
      // For each trip it starts anew: it isn't where it was on the last one.
      if (flies) drone.receive(answer)
      else drone = foreseeDrone(answer)
      flies = isFlying(answer.state, id)
      walk.receive(answer)
    },
    seen: (latest) => by(latest).seen(latest),
    frame: (came, alpha) => by(came.current).frame(came, alpha),
  }
}
