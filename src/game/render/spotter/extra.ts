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
import { DRONE } from "@/src/game/sim/spotter/drone"
import { soundsIn } from "@/src/game/sim/spotter/gadgets"
import { GADGETS, gadgetAt, KINDS, lootAt } from "@/src/game/sim/spotter/places"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Extra } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { block, join, post } from "@/src/shared/render/shapes"

/* What the town has besides in this game: the drone, what is to be fetched, and what makes a noise. */

/** An old suitcase, large enough to be told from what else lies about. */
const caseOf = () =>
  join([
    block({ x: -0.42, z: -0.2, width: 0.84, depth: 0.4 }, 0, 0.55, 0xc8452e),
    block({ x: -0.3, z: -0.21, width: 0.1, depth: 0.42 }, 0, 0.56, 0xf0d9a0, 0),
    block({ x: 0.2, z: -0.21, width: 0.1, depth: 0.42 }, 0, 0.56, 0xf0d9a0, 0),
  ])

/**
 * The drone as who walks sees it: over them it is out of their picture, but the light that it
 * throws on the ground is there for them to go after, the wider and weaker the higher it is.
 */
const createDrone = (material: Material, isShown: boolean) => {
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
  body.visible = isShown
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
    show({ x, y, up }: SpotterState["hunt"]["drone"], seconds: number) {
      const share = at && isShown ? 1 - Math.exp(-9 * seconds) : 1
      const from = at ?? { x, y, up }
      at = {
        x: from.x + (x - from.x) * share,
        y: from.y + (y - from.y) * share,
        up: from.up + (up - from.up) * share,
      }
      const high = at.up / DRONE.top
      const now = performance.now() / 1000
      body.position.set(at.x / TILE, 3 + high * 30, at.y / TILE)
      body.rotation.y = now * 0.4
      lamp.visible = now % 1 < 0.5
      beam.position.set(at.x / TILE, 0.06, at.y / TILE)
      beam.scale.setScalar(1.5 + high * 9)
      beamLook.opacity = 0.34 * (1 - high) ** 2
      group.updateMatrixWorld(true)
    },
    dispose() {
      for (const each of [shape, lampShape, lampLook, disc, beamLook])
        each.dispose()
    },
  }
}

/** `isWalker` says who looks: whoever flies the drone never sees it. */
export const createSpotterExtra =
  (isWalker: boolean) =>
  (material: Material): Extra => {
    const group = new Group()
    const drone = createDrone(material, isWalker)
    group.add(drone.group)
    const shape = caseOf()
    const ring = new RingGeometry(0.62, 0.74, 28).rotateX(-Math.PI / 2)
    const glow = new MeshBasicMaterial({
      ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
      color: 0x8a5a18,
    })
    const things = Array.from({ length: HUNT.loot }, () => {
      const one = new Group()
      const light = new Mesh(ring, glow)
      light.position.y = 0.05
      one.add(readyMesh(shape, material, "case", SHADED), light)
      group.add(one)
      return one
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
      show(state, seconds, isSeen) {
        const spotted = state as SpotterState
        const { hunt, yard } = spotted
        drone.show(hunt.drone, seconds)
        things.forEach((thing, i) => {
          const at =
            i < hunt.loot.length ? lootAt(yard.map, hunt.loot[i]) : undefined
          thing.visible = at !== undefined && isSeen(at)
          if (at) thing.position.set(at.x / TILE, 0, at.y / TILE)
          thing.updateMatrixWorld(true)
        })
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
        for (const each of [shape, ring, glow]) each.dispose()
      },
    }
  }
