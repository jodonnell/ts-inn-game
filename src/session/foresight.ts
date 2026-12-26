import type { Answer } from "@/src/shared/net/messages"
import type { Foresight } from "@/src/shared/session/rules"
import type { GameState } from "@/src/sim/state"
import type { Place, World } from "@/src/sim/world"
import {
  createPrediction,
  type Prediction,
  type PredictionOptions,
} from "./prediction"

/** Puts a player somewhere else in a state. */
const moved = (state: GameState, playerId: string, place: Place): GameState => {
  const players = state.players.map((player) =>
    player.id === playerId ? { ...player, place } : player,
  )
  return { ...state, players }
}
type Moved = typeof moved

/** The same, for each picture: it makes no new state while nothing changes. */
const createMover = (): Moved => {
  let before: Parameters<Moved> | null = null
  let result: GameState
  return (...now) => {
    if (!before?.every((each, index) => each === now[index])) {
      result = moved(...now)
    }
    before = now
    return result
  }
}

/**
 * What of the inn is shown to who plays in another window as soon as they do it: where they
 * are, and nothing else. See prediction.ts.
 */
export const foreseeInn = (
  inn: World,
  first: Answer<GameState>,
  playerId: string,
  options?: PredictionOptions,
): Foresight<GameState> & Pick<Prediction, "foreseen"> => {
  const prediction = createPrediction(inn, first, playerId, options)
  const movePrevious = createMover()
  const moveCurrent = createMover()
  return {
    step: prediction.step,
    receive: prediction.receive,
    foreseen: prediction.foreseen,
    seen: (latest) => moved(latest, playerId, prediction.shown().current),
    frame({ previous, current, alpha }, ownAlpha) {
      const own = prediction.shown()
      return {
        previous: movePrevious(previous, playerId, own.previous),
        current: moveCurrent(current, playerId, own.current),
        ...{ alpha, ownAlpha, ownWay: prediction.walked() },
      }
    },
  }
}
