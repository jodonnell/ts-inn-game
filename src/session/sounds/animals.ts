import type { Config } from "@/src/sim/config"
import { sinceBark } from "@/src/sim/dog"
import { isLoose } from "@/src/sim/mice"
import type { GameState } from "@/src/sim/state"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

const HEARS_MICE: Heard = { loud: 2, silent: 9 }
/** How many steps a mouse's feet patter for, and then again as it runs on. */
export const PATTER_EVERY = 6
/** The dog is loud: it is to be heard that he wants something, wherever he is. */
const HEARS_DOG: Heard = { loud: 4, silent: 34, throughWalls: 0.45 }
type AnimalEarsOptions = Readonly<{
  listener: Listener
  play: Play
  config: Config
}>

/** The mice, and the dog. */
export const createAnimalEars = ({
  listener: { loudnessAt },
  play,
  config,
}: AnimalEarsOptions) => {
  const hearMice = (last: GameState, state: GameState) => {
    for (const [room, mouse] of Object.entries(state.mice)) {
      const before = last.mice[room]
      if (!isLoose(mouse) || !mouse.way) continue
      const loudness = loudnessAt(state, mouse.place, HEARS_MICE)
      if (loudness === 0) continue
      const fled = isLoose(before) && before.flees && before.way
      if (mouse.flees && !fled) play("squeak", { loudness })
      const [then, now] = [last, state].map(({ step }) =>
        Math.floor(step / PATTER_EVERY),
      )
      if (now > then) play("patter", { loudness })
    }
  }

  const hearDog = (last: GameState, state: GameState) => {
    const { dog } = state
    if (!dog || state.step <= last.step) return
    const since = sinceBark(dog, state.step, config)
    // Of a few states at once, the last still hears it.
    if (since === null || since >= state.step - last.step) return
    const loudness = loudnessAt(state, dog.place, HEARS_DOG)
    if (loudness > 0) play("bark", { loudness })
  }

  return { hearMice, hearDog }
}
