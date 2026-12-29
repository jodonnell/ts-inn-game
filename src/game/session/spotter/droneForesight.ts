import { stepDrone, type Drone } from "@/src/game/sim/spotter/drone"
import { FLYING, type PilotInput } from "@/src/game/sim/spotter/input"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Answer } from "@/src/shared/net/messages"
import type { Foresight, Sent } from "@/src/shared/session/rules"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"

/** No answer is waited for over more steps than these. */
const MOST_KEPT = 200
/** Of what an answer puts right, so much is still left a step later. */
const LEFT = 0.8

const withDrone = (state: SpotterState, drone: Drone): SpotterState => ({
  ...state,
  hunt: { ...state.hunt, drone },
})

type Place = Pick<Drone, "x" | "y" | "up">
const mixed = (
  one: Place,
  other: Place,
  by: (a: number, b: number) => number,
) => ({
  ...{ x: by(one.x, other.x), y: by(one.y, other.y), up: by(one.up, other.up) },
})

/**
 * Shows who flies the drone at once where it goes, from the last answer on by the inputs that
 * it hasn't used yet. Who else walks and hunts is seen as it comes.
 */
export const foreseeDrone = (
  first: Answer<SpotterState>,
): Foresight<SpotterState> => {
  let drone = first.state.hunt.drone
  /** The last input that the answer has used. */
  let last: PlayerInput = NO_INPUT
  let unused: readonly Sent[] = []
  /** How far it is shown from where it is, after an answer that was another. */
  let off: Place = { x: 0, y: 0, up: 0 }
  const shown = (): Drone => ({
    ...drone,
    ...mixed(drone, off, (is, by) => Math.round(is + by)),
  })
  let previous = shown()
  return {
    step(sent) {
      previous = shown()
      off = mixed(off, off, (by) => (Math.abs(by) < 8 ? 0 : by * LEFT))
      if (!sent) return
      unused = [...unused, sent].slice(-MOST_KEPT)
      drone = stepDrone(drone, sent.input as PilotInput)
    },
    receive({ state, used }) {
      const before = shown()
      last = unused.find(({ number }) => number === used.input)?.input ?? last
      unused = unused.filter(({ number }) => number > used.input)
      let { ahead } = used
      drone = state.hunt.drone
      for (const { input } of unused) {
        // The other window has flown on by itself already as it is in this one.
        if (ahead > 0 && FLYING.goesOn(last, input)) ahead -= 1
        else {
          ahead = 0
          drone = stepDrone(drone, input as PilotInput)
        }
      }
      off = mixed(before, drone, (was, is) => was - is)
    },
    seen: (latest) => withDrone(latest, shown()),
    frame(came, alpha) {
      const now = shown()
      const between = mixed(previous, now, (a, b) => a + (b - a) * alpha)
      return {
        ...came,
        current: withDrone(came.current, { ...now, ...between }),
      }
    },
  }
}
