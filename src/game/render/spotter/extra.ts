import {
  AdditiveBlending,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from "three"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { LAYOUTS, wallsIn } from "@/src/game/sim/spotter/layouts"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Extra } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { block, join, post, spindle } from "@/src/shared/render/shapes"

/* What the town has besides in this game: firs that come and go, and what is to be fetched. */

/** The same mess every time, from 0 to 1. */
const mess = (seed: number) => {
  const x = Math.sin(seed * 91.7 + 47.3) * 24634.6345
  return x - Math.floor(x)
}

const fir = (x: number, z: number, seed: number): BufferGeometry[] => {
  const tall = 5 + mess(seed) * 2.6
  const wide = 1 + mess(seed + 1) * 0.35
  const color = mess(seed + 2) > 0.5 ? 0x24463a : 0x2c5238
  return [
    post({ x, z }, 0.17, 0.12, 0, 1.4, 0x4a3a30),
    ...[0, 1, 2].map((i) =>
      spindle(
        { x, z },
        [
          [wide * (1 - i * 0.26), 0.9 + (i * tall) / 4.4],
          [0, 0.9 + (i * tall) / 4.4 + tall * 0.42],
        ],
        ...([color, 7] as const),
      ),
    ),
  ]
}

const rowOf = (layout: number) =>
  join(
    wallsIn(layout).flatMap(({ x, y, width, depth }) =>
      Array.from({ length: Math.ceil(depth / 0.95) }, (_, i) => {
        const seed = x * 7 + y * 3 + i
        const side = i % 2 === 0 ? 0.28 : 0.72
        return fir(
          x + width * side + (mess(seed) - 0.5) * 0.4,
          Math.min(y + depth - 0.3, y + 0.4 + i * 0.95),
          seed,
        )
      }).flat(),
    ),
  )

/** An old suitcase, large enough to be told from what else lies about. */
const caseOf = () =>
  join([
    block({ x: -0.42, z: -0.2, width: 0.84, depth: 0.4 }, 0, 0.55, 0xc8452e),
    block({ x: -0.3, z: -0.21, width: 0.1, depth: 0.42 }, 0, 0.56, 0xf0d9a0, 0),
    block({ x: 0.2, z: -0.21, width: 0.1, depth: 0.42 }, 0, 0.56, 0xf0d9a0, 0),
  ])

/** Under the ground, where nobody sees them */
const DEEP = -9
/** So quickly they come and go. */
const GROWS = 1.6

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
    const rows = LAYOUTS.map((_, layout) => {
      const mesh = readyMesh(rowOf(layout), material, `firs ${layout}`, SHADED)
      group.add(mesh)
      return mesh
    })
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
    let isFirst = true
    return {
      group,
      show(state, seconds, isSeen) {
        const { hunt } = state as SpotterState
        rows.forEach((row, layout) => {
          const to = layout === hunt.layout ? 0 : DEEP
          const share = isFirst ? 1 : 1 - Math.exp(-GROWS * seconds)
          row.position.y += (to - row.position.y) * share
          row.updateMatrixWorld()
          row.visible = row.position.y > DEEP + 0.2
        })
        isFirst = false
        drone.show(hunt.drone, seconds)
        things.forEach((thing, i) => {
          const at = hunt.loot[i]
          thing.visible = at !== undefined && isSeen(at)
          if (at) thing.position.set(at.x / TILE, 0, at.y / TILE)
          thing.updateMatrixWorld(true)
        })
      },
      dispose() {
        drone.dispose()
        for (const row of rows) row.geometry.dispose()
        for (const each of [shape, ring, glow]) each.dispose()
      },
    }
  }
