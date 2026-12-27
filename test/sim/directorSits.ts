import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"

/** With the director of the bank in a seat of the lobby, who is there for a story and is no guest. */
export const withDirectorIn = (state: GameState, seat: string): GameState => {
  const { down: place } = seatWith(world, seat)!
  const director = { who: "crewe", does: "sits", since: state.step } as const
  return {
    ...state,
    stories: { beats: [], cast: [{ ...director, place, seat }] },
  }
}
