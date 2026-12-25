import { isYolk } from "@/src/sim/slipping"
import type { GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** How many steps are between two clucks, by which she can be found. */
export const CLUCKS_EVERY = 70
const HEARS_CLUCKS: Heard = { loud: 3, silent: 11 }
/** She wants everybody to know. */
const HEARS_CACKLE: Heard = { loud: 4, silent: 20, throughWalls: 0.3 }
const HEARS_SLIPS: Heard = { loud: 4, silent: 18, throughWalls: 0.3 }

type HenEarsOptions = Readonly<{ listener: Listener; play: Play }>

/** The hen, and who steps on an egg of hers. */
export const createHenEars =
  ({ listener: { loudnessAt }, play }: HenEarsOptions) =>
  (last: GameState, state: GameState) => {
    const bird = state.hen?.bird
    if (bird) {
      const hasLaid = state.hen.laid > (last.hen?.laid ?? 0)
      const turnOf = ({ step }: GameState) => Math.floor(step / CLUCKS_EVERY)
      const how = hasLaid ? HEARS_CACKLE : HEARS_CLUCKS
      const loudness = loudnessAt(state, bird.place, how)
      const isDue = hasLaid || turnOf(state) > turnOf(last)
      if (isDue && loudness > 0)
        play(hasLaid ? "cackle" : "cluck", { loudness })
    }
    const before = new Set(last.mud.map(({ id }) => id))
    for (const patch of state.mud) {
      if (before.has(patch.id) || !isYolk(patch)) continue
      const loudness = loudnessAt(state, middleOf(patch), HEARS_SLIPS)
      if (loudness === 0) continue
      play("splat", { loudness })
      play("yelp", { loudness })
    }
  }
