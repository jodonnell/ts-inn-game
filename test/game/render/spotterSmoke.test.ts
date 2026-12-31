import { InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from "three"
import { afterAll, expect, it } from "vitest"
import { createYardCamera } from "@/src/outside/combat/render/yard/camera"
import { createSmoke } from "@/src/game/render/spotter/smoke"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { beginOut } from "../sim/spotter/out"

/* What the walker throws down: they go by what they see of it, to stay in it. */

const TILE = 3200
const smoke = createSmoke()
afterAll(smoke.dispose)
const out = beginOut()
const [x, y] = [100 * TILE, 90 * TILE]
const towards = createYardCamera().position.clone().normalize()
/** So many seconds after it was thrown. */
const after = (seconds: number) => {
  const since = out.step
  const hunt = { ...out.hunt, smoke: { x, y, since } }
  smoke.show({ ...out, hunt, step: since + seconds * STEPS_PER_SECOND })
}
const drawn = () => {
  const all: Mesh[] = []
  smoke.group.traverseVisible((each: Object3D) => {
    if (each instanceof Mesh) all.push(each)
  })
  return all
}
/** How far the middles of its puffs are from where it was thrown, and how large each is, in tiles. */
const puffs = () =>
  drawn().flatMap((mesh) =>
    mesh instanceof InstancedMesh
      ? Array.from({ length: mesh.count }, (_, i) => {
          const at = new Matrix4()
          mesh.getMatrixAt(i, at)
          at.premultiply(mesh.matrixWorld)
          // Where the camera sees it, at its usual height
          const place = new Vector3().setFromMatrixPosition(at)
          place.addScaledVector(towards, (0.9 - place.y) / towards.y)
          return {
            far: Math.hypot(place.x - x / TILE, place.z - y / TILE),
            size: new Vector3().setFromMatrixScale(at).x,
          }
        })
      : [],
  )

it("is there while it hides somebody, and is drawn at once", () => {
  smoke.show(out)
  expect(drawn()).toHaveLength(0)
  after(2)
  expect(drawn()).toHaveLength(1)
})

it("is seen about as wide as it hides", () => {
  after(2)
  const wide = HUNT.smoke.wide / TILE
  // A puff is hardly anything any more at its edge.
  const seen = Math.max(...puffs().map(({ far, size }) => far + size * 0.5))
  expect(Math.abs(seen - wide)).toBeLessThan(0.5)
})

it("bursts out at once, and then spreads", () => {
  after(0.05)
  const first = Math.max(...puffs().map(({ far }) => far))
  after(2)
  expect(first).toBeGreaterThan(0.4)
  expect(first).toBeLessThan(Math.max(...puffs().map(({ far }) => far)))
})
