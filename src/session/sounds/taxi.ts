import { stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { missingIn } from "@/src/sim/vanished"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** The taxi honks as it comes, and again every so many seconds. */
const HONKS_EVERY_SECONDS = 15
/** How loud its horn is in the inn, as it stands in the street. */
const HORN_INSIDE = 0.6
/** How near who has vanished is heard to snore, and how much of that through a door. */
const HEARS_SNORES: Heard = { loud: 2, silent: 10, throughWalls: 0.4 }

/** How often it has honked by a state, or 0 while none waits. */
const honksBy = (state: GameState, config: Config): number => {
  const hides = missingIn(state)?.hides
  if (!hides) return 0
  const waits = stepsIn(config.troubles.vanished.waits, config)
  const left = stepsIn(hides.until - timeOf(state, config), config)
  const every = HONKS_EVERY_SECONDS * config.stepsPerSecond
  return 1 + Math.max(0, Math.floor((waits - left) / every))
}

/** What is heard of a taxi whose guest has vanished, and of that guest: see vanished.ts. */
export const createTaxiEars = ({
  listener: { loudnessAt },
  play,
  config,
}: Readonly<{ listener: Listener; play: Play; config: Config }>) => ({
  hearTaxi: (last: GameState, state: GameState) => {
    if (honksBy(state, config) > honksBy(last, config))
      play("horn", { loudness: HORN_INSIDE })
    const guest = missingIn(state)
    if (!guest?.says) return
    const { since } = guest.says
    if (since <= last.step || since > state.step) return
    const loudness = loudnessAt(state, guest.place, HEARS_SNORES)
    if (loudness > 0) play("snore", { loudness })
  },
})
