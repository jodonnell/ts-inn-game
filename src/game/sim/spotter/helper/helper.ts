import { isFlying, walkerOf } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { flies, saysOfFlight } from "./flying"
import type { Order, Says } from "./state"
import { createWalker } from "./walking"

/**
 * Somebody who does the other job for who plays alone, whichever that is. They play by the
 * same rules as anybody, with nothing but an input. In the diner they stay where they are.
 */
export const createHelper = (id: string) => {
  const walker = createWalker(id)
  /** When the trip began that they are on. */
  let since = -1
  const isOut = (state: SpotterState) => state.refuge.phase === "out"
  const isWalking = (state: SpotterState) =>
    isOut(state) && walkerOf(state) === id
  return {
    id,
    input(state: SpotterState): PlayerInput {
      if (!isOut(state)) return NO_INPUT
      if (isFlying(state, id)) return flies(state)
      if (state.refuge.since !== since) {
        since = state.refuge.since
        walker.forget()
      }
      return walker.input(state)
    },
    /** Sends them somewhere, or home. It does nothing unless they are out there. */
    send(order: Order, state: SpotterState) {
      if (!isWalking(state)) return
      // One who hasn't gone a step yet mustn't forget it.
      if (state.refuge.since !== since) walker.forget()
      since = state.refuge.since
      walker.send(order, state)
    },
    says(state: SpotterState): Says | null {
      if (!isOut(state)) return null
      return isFlying(state, id) ? saysOfFlight(state) : walker.says()
    },
  }
}
export type Helper = ReturnType<typeof createHelper>

/** The helper has always eaten: what there is goes to those who live there. */
export const withHelper = (state: SpotterState, id: string): SpotterState =>
  state.own[id]?.ate === false
    ? { ...state, own: { ...state.own, [id]: { ...state.own[id], ate: true } } }
    : state
