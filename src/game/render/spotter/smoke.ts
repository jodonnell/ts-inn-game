import { Group, Mesh, MeshBasicMaterial, SphereGeometry } from "three"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { TILE } from "@/src/outside/town/sim/place"

/** So many puffs of it, each going round a little */
const PUFFS = 26
/** So far apart they lie evenly over a disc. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
/** In seconds: how long it takes to come, and to go. */
const [COMES, GOES] = [0.5, 1.6]

/** What the walker throws down: a low, grey cloud that one can still see somebody through. */
export const createSmoke = () => {
  const group = new Group()
  const shape = new SphereGeometry(1, 12, 9)
  const look = new MeshBasicMaterial({
    ...{ color: 0x8f959c, transparent: true, depthWrite: false },
  })
  const wide = HUNT.smoke.wide / TILE
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const mesh = new Mesh(shape, look)
    group.add(mesh)
    const far = Math.sqrt((i + 0.5) / PUFFS) * (wide - 0.8)
    return { mesh, far, turn: i * GOLDEN, size: 0.85 + ((i * 7) % 5) * 0.14 }
  })
  return {
    group,
    show({ hunt: { smoke }, step }: SpotterState) {
      group.visible = smoke !== null
      if (!smoke) return
      const age = (step - smoke.since) / STEPS_PER_SECOND
      const left = HUNT.smoke.lasts / STEPS_PER_SECOND - age
      const out = Math.min(1, 0.2 + age / COMES)
      look.opacity = 0.2 * Math.max(0, Math.min(1, left / GOES))
      const now = performance.now() / 1000
      group.position.set(smoke.x / TILE, 0, smoke.y / TILE)
      puffs.forEach(({ mesh, far, turn, size }, i) => {
        const at = turn + now * 0.12
        const up = 0.55 + 0.25 * Math.sin(now * 0.9 + i)
        mesh.position.set(
          ...([
            Math.cos(at) * far * out,
            up,
            Math.sin(at) * far * out,
          ] as const),
        )
        mesh.scale.setScalar(size * out)
      })
      group.updateMatrixWorld(true)
    },
    dispose() {
      shape.dispose()
      look.dispose()
    },
  }
}
