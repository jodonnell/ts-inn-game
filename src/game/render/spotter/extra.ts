import {
  AdditiveBlending,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  type Material,
} from "three"
import { DRONE, isDown } from "@/src/game/sim/spotter/drone"
import { soundsIn } from "@/src/game/sim/spotter/gadgets"
import { GADGETS, gadgetAt, KINDS } from "@/src/game/sim/spotter/places"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Extra } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { block, join, post } from "@/src/shared/render/shapes"

/* What the town has besides in this game: the drone, and what makes a noise. */

/**
 * The drone as who walks sees it: over them it is out of their picture, but the light that it
 * throws on the ground is there for them to go after, the wider and weaker the higher it is.
 */
const createDrone = (material: Material) => {
  const group = new Group()
  const arms = [
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [0.3, 0.3],
  ] as const
  const shape = join([
    block({ x: -0.2, z: -0.16, width: 0.4, depth: 0.32 }, 0, 0.16, 0x2a2e36),
    ...arms.flatMap(([x, z]) => [
      block(
        { x: x - 0.05, z: z - 0.05, width: 0.1, depth: 0.1 },
        0.06,
        0.1,
        0x4a4f5a,
        0,
      ),
      post({ x, z }, 0.2, 0.2, 0.17, 0.02, 0x8a909c),
    ]),
  ])
  const body = readyMesh(shape, material, "drone", { casts: true })
  const lampShape = new SphereGeometry(0.07, 8, 6)
  const lampLook = new MeshBasicMaterial({ color: 0xff3020 })
  const lamp = new Mesh(lampShape, lampLook)
  body.add(lamp)
  const disc = new CircleGeometry(1, 40).rotateX(-Math.PI / 2)
  const beamLook = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    color: 0x7fb8d8,
  })
  const beam = new Mesh(disc, beamLook)
  beam.frustumCulled = false
  group.add(body, beam)
  let at: Readonly<{ x: number; y: number; up: number }> | null = null
  return {
    group,
    /** `isShown` says whether it is over who looks, and not flown by them. */
    show(
      drone: SpotterState["hunt"]["drone"],
      seconds: number,
      isShown: boolean,
    ) {
      const { x, y, up } = drone
      const isLying = isDown(drone)
      body.visible = isShown
      const share = at && isShown ? 1 - Math.exp(-9 * seconds) : 1
      const from = at ?? { x, y, up }
      at = {
        x: from.x + (x - from.x) * share,
        y: from.y + (y - from.y) * share,
        up: from.up + (up - from.up) * share,
      }
      const high = at.up / DRONE.top
      const now = performance.now() / 1000
      body.position.set(at.x / TILE, isLying ? 0.1 : 3 + high * 30, at.y / TILE)
      body.rotation.set(0, isLying ? 0.7 : now * 0.4, isLying ? 0.5 : 0)
      lamp.visible = now % (isLying ? 0.25 : 1) < (isLying ? 0.12 : 0.5)
      beam.position.set(at.x / TILE, 0.06, at.y / TILE)
      beam.scale.setScalar(1.5 + high * 9)
      beamLook.opacity = isLying ? 0 : 0.34 * (1 - high) ** 2
      group.updateMatrixWorld(true)
    },
    dispose() {
      for (const each of [shape, lampShape, lampLook, disc, beamLook])
        each.dispose()
    },
  }
}

/** Of who looks this is the id: whoever flies the drone never sees it. */
export const createSpotterExtra =
  (id: string) =>
  (material: Material): Extra => {
    const group = new Group()
    const drone = createDrone(material)
    group.add(drone.group)
    const ring = new RingGeometry(0.62, 0.74, 28).rotateX(-Math.PI / 2)
    const glow = new MeshBasicMaterial({
      ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
      color: 0x8a5a18,
    })
    const waves = GADGETS.map(() => {
      const look = glow.clone()
      const one = new Mesh(ring, look)
      one.frustumCulled = false
      group.add(one)
      return { one, look }
    })
    return {
      group,
      show(state, seconds) {
        const spotted = state as SpotterState
        const { hunt, yard, refuge } = spotted
        drone.show(hunt.drone, seconds, walkerOf(spotted) === id)
        drone.group.visible = refuge.phase === "out"
        // What sounds has rings go out from it over the ground.
        const sounding = soundsIn(spotted)
        waves.forEach(({ one, look }, i) => {
          one.visible = sounding.includes(i)
          if (!one.visible) return
          const { x, y } = gadgetAt(yard.map, i)
          const age = (performance.now() / 900) % 1
          const wide = Math.min(7, KINDS[GADGETS[i].kind].heard / TILE / 6)
          one.position.set(x / TILE, 0.07, y / TILE)
          one.scale.setScalar(0.4 + age * wide)
          look.color.setHex(0xc04a20).multiplyScalar(1.6 * (1 - age))
          one.updateMatrixWorld(true)
        })
      },
      dispose() {
        drone.dispose()
        for (const { look } of waves) look.dispose()
        for (const each of [ring, glow]) each.dispose()
      },
    }
  }
