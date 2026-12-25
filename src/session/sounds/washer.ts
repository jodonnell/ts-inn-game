import type { GameState, Walker } from "@/src/sim/state"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** It is heard nearly all over the inn, for players to know that something is up. */
const HEARS_WASHER: Heard = { loud: 4, silent: 60, throughWalls: 0.45 }
/** How many steps are between two thumps: about as often as it leans to one side. */
export const THUMPS_EVERY = 6
/** How loud they are as it does something. */
const THUMPS: Readonly<Record<Walker["does"], number>> = {
  ...{ shakes: 0.5, walks: 0.6, bangs: 1, shies: 0.7 },
  ...{ held: 0.6, slips: 0.7, off: 0 },
}

/** The washer that walks, until its plug is out. */
export const createWasherEars =
  ({ loudnessAt }: Listener, play: Play) =>
  (last: GameState, state: GameState) => {
    const { walker } = state
    if (!walker) return
    const loudness = loudnessAt(state, walker.place, HEARS_WASHER)
    if (loudness === 0) return
    const { does } = walker
    if (does === "off") {
      const isNew = last.walker !== undefined && last.walker.does !== "off"
      if (isNew) play("powerOut", { loudness: 0.5 * loudness })
      return
    }
    const [then, now] = [last, state].map(({ step }) =>
      Math.floor(step / THUMPS_EVERY),
    )
    if (now > then) play("clunk", { loudness: THUMPS[does] * loudness })
  }
