import { BOX, isOnDesk } from "@/src/sim/boxOnDesk"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { middleOf, type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

const HEARS_BOX: Heard = { loud: 4, silent: 14, throughWalls: 0.4 }

type BoxEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>

/** The box on the front desk, as it is shoved off it: see stepBox.ts in src/sim. */
export const createBoxEars =
  ({ world, listener: { loudnessAt }, play, config }: BoxEarsOptions) =>
  (last: GameState, state: GameState) => {
    const [was, at] = [last, state].map(({ keepsakes }) => keepsakes[BOX])
    if (was === at || at?.kind !== "floor") return
    if (!isOnDesk(world, was, config) || isOnDesk(world, at, config)) return
    const middle = middleOf({ ...at, ...config.mother.size })
    const loudness = loudnessAt(state, middle, HEARS_BOX)
    if (loudness > 0) play("clunk", { loudness })
  }
