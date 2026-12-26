import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"

/** With Helen Pell in a seat of the lobby, who is there for a story and is no guest. */
export const withHelenIn = (state: GameState, seat: string): GameState => {
  const { down: place } = seatWith(world, seat)!
  const helen = { who: "helen", does: "sits", since: state.step } as const
  return { ...state, stories: { beats: [], cast: [{ ...helen, place, seat }] } }
}
