import { Group } from "three"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { TILE } from "@/src/outside/town/sim/place"
import { createPuffs } from "./puffs"

/** So many puffs of it, each going round a little */
const PUFFS = 46
/** So far apart they lie evenly over a disc. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
/** In seconds: how long it takes to come, and to go. */
const [COMES, GOES] = [0.5, 1.6]
/** How large a puff is at most, in tiles, and how thick. */
const [LARGE, THICK] = [1.9, 0.14]

/** What the walker throws down: a low, grey cloud that one can still see somebody through. */
export const createSmoke = () => {
  const group = new Group()
  const wide = HUNT.smoke.wide / TILE
  const puffs = createPuffs(PUFFS, 0xa4abb4)
  group.add(puffs.mesh)
  const all = Array.from({ length: PUFFS }, (_, i) => {
    const size = LARGE * (0.7 + ((i * 7) % 5) * 0.075)
    return {
      ...{ size, turn: i * GOLDEN, bright: 0.72 + ((i * 3) % 7) * 0.045 },
      far: Math.sqrt((i + 0.5) / PUFFS) * (wide - size * 0.5),
    }
  })
  return {
    group,
    show({ hunt: { smoke }, step }: SpotterState) {
      group.visible = smoke !== null
      if (!smoke) return
      const age = (step - smoke.since) / STEPS_PER_SECOND
      const left = HUNT.smoke.lasts / STEPS_PER_SECOND - age
      // Out with a burst, and then ever slower
      const out = 1 - 0.8 * (1 - Math.min(1, age / COMES)) ** 2
      puffs.thicken(THICK * Math.max(0, Math.min(1, left / GOES)))
      const now = performance.now() / 1000
      group.position.set(smoke.x / TILE, 0, smoke.y / TILE)
      all.forEach(({ far, turn, size, bright }, i) => {
        const at = turn + now * 0.12
        const up = 0.9 + 0.25 * Math.sin(now * 0.9 + i)
        const [x, z] = [Math.cos(at) * far * out, Math.sin(at) * far * out]
        puffs.put(i, { x, y: up, z }, size * (0.4 + 0.6 * out), bright)
      })
      group.updateMatrixWorld(true)
    },
    dispose: puffs.dispose,
  }
}
