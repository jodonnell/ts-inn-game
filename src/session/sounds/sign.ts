import type { GameState } from "@/src/sim/state"
import { middleOf, type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** Only who is about there hears it. */
const HEARS_IT: Heard = { loud: 3, silent: 9, throughWalls: 0.2 }
/** A switch sounds higher than a door that shuts. */
const CLICK = { loudness: 0.6, pitch: 1.9 }

type SignEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
}>

/** The switch of the sign out front, as it is put out or on again: see vacancy.ts. */
export const createSignEars =
  ({ world, listener: { loudnessAt }, play }: SignEarsOptions) =>
  (last: GameState, state: GameState) => {
    const area = world.vacancy?.switch
    if (!area || last.noVacancy === state.noVacancy) return
    const near = loudnessAt(state, middleOf(area), HEARS_IT)
    if (near > 0) play("latch", { ...CLICK, loudness: CLICK.loudness * near })
  }
