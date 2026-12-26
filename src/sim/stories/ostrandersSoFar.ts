import type { GameState } from "../state"
import { hasDone } from "./deeds"

/**
 * How many of three things have brought the Ostranders closer: one of them has got the
 * umbrella back, she knows that he asked for her room, and they had only a wall between them.
 */
export const closerBy = (state: Pick<GameState, "stories">): number =>
  [
    hasDone(state, "ostranders-1", "umbrellaGiven") ||
      hasDone(state, "ostranders-2", "umbrellaTaken"),
    hasDone(state, "ostranders-2", "heAsked"),
    hasDone(state, "ostranders-3", "neighbors"),
  ].filter(Boolean).length
