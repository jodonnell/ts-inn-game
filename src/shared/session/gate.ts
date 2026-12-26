import { NO_INPUT } from "@/src/shared/sim/input"
import type { InputSource } from "./devices"

/**
 * Stands between a player's controls and their game. While a menu is open over
 * it, the keys are the menu's, and the player stands still in the game.
 */
export const createGate = (source: InputSource) => {
  let isShut = false
  const game: InputSource = {
    update() {
      if (!isShut) source.update()
    },
    takeInput: (told) => (isShut ? NO_INPUT : source.takeInput(told)),
    release() {
      if (!isShut) source.release()
    },
    isFastForward: () => !isShut && (source.isFastForward?.() ?? false),
  }
  return {
    /** What to give to the game. */
    game,
    /** What is down as it shuts or opens counts once it goes down anew. */
    shut(next: boolean) {
      if (next === isShut) return
      isShut = next
      source.release()
    },
  }
}
export type Gate = ReturnType<typeof createGate>
