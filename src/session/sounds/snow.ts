import type { GameState } from "@/src/sim/state"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** A snowball that lands is about as soft as something picked up, and sounds like it. */
const HEARS_SNOW: Heard = { loud: 3, silent: 12 }

/** The snowballs that have landed since the state before. */
export const hearSnow = (
  { loudnessAt }: Listener,
  play: Play,
  last: GameState,
  state: GameState,
) => {
  const flying = state.snowFight?.balls ?? []
  const landed = (last.snowFight?.balls ?? []).filter(
    ({ by, since }) =>
      !flying.some((ball) => ball.by === by && ball.since === since),
  )
  for (const { to } of landed) {
    const loudness = loudnessAt(state, to, HEARS_SNOW)
    if (loudness > 0) play("rustle", { loudness })
  }
}
