import type { GameState } from "@/src/sim/state"
import { distance } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** How far a bed is heard that somebody drags, also from behind doors. */
const HEARS_DRAGGING: Heard = { loud: 3, silent: 14, throughWalls: 0.4 }
/** It bumps on the floor each time it has come along for so many steps. */
const BUMPS_EVERY = 12
/** Lower and softer than a door that slams. */
const BUMP = { pitch: 0.7, loudness: 0.4 }

type BedEarsOptions = Readonly<{
  listener: Listener
  play: Play
}>

/** A bed that breaks, and the spare one as it is dragged along and put up. */
export const createBedEars = ({
  listener: { loudnessAt },
  play,
}: BedEarsOptions) => {
  const hearBed = (last: GameState, state: GameState) => {
    const [was, now] = [last.brokenBed, state.brokenBed]
    // The whole inn hears that.
    if (now && !was) return play("slam", { loudness: 1, pitch: 0.8 })
    if (!was || was.takes || now?.takes) return
    const loudness = loudnessAt(
      ...([state, (now ?? was).spare, HEARS_DRAGGING] as const),
    )
    if (loudness === 0) return
    if (!now) return play("slam", { ...BUMP, loudness: 0.7 * loudness })
    const isDragged =
      now.heldBy.length === 1 && distance(was.spare, now.spare) > 0
    const [then, by] = [last, state].map(({ step }) =>
      Math.floor(step / BUMPS_EVERY),
    )
    if (isDragged && by > then)
      play("slam", { ...BUMP, loudness: BUMP.loudness * loudness })
  }
  return { hearBed }
}
