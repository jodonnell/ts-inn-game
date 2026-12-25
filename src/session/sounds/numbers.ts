import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** How one is heard that is hung up, or falls by itself, */
const HEARS_ONE: Heard = { loud: 3, silent: 12, throughWalls: 0.4 }
/** and how loud it is at least as all fall, which the whole inn hears. */
const ALL_AT_LEAST = 0.4
/** A nail that goes in sounds higher than a door that shuts. */
const HUNG = { loudness: 0.7, pitch: 1.6 }

type NumberEarsOptions = Readonly<{
  listener: Listener
  play: Play
  config: Config
}>

/** The numbers of guest rooms, as they fall off the doors and are hung up again. */
export const createNumberEars = ({
  listener: { placeIn, loudnessAt },
  play,
  config,
}: NumberEarsOptions) => {
  const loudnessOf = (state: GameState, id: string) => {
    const at = state.numbers[id]
    return at?.kind === "floor"
      ? loudnessAt(
          state,
          middleOf({ ...at, ...config.numbers.size }),
          HEARS_ONE,
        )
      : 0
  }
  return (last: GameState, state: GameState) => {
    const fell = Object.keys(state.numbers).filter(
      (id) =>
        state.numbers[id].kind === "floor" && !Object.hasOwn(last.numbers, id),
    )
    if (fell.length > 0) {
      const least = fell.length > 1 ? ALL_AT_LEAST : 0
      const loudness = Math.max(
        least,
        ...fell.map((id) => loudnessOf(state, id)),
      )
      if (loudness > 0) play("clatter", { loudness })
    }
    for (const [id, was] of Object.entries(last.numbers)) {
      if (was.kind !== "carried" || Object.hasOwn(state.numbers, id)) continue
      const by = state.players.find((player) => player.id === was.by)
      if (!by || !placeIn(state)) continue
      const loudness = HUNG.loudness * loudnessAt(state, by.place, HEARS_ONE)
      if (loudness > 0) play("latch", { ...HUNG, loudness })
    }
  }
}
