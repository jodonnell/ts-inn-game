import {
  AdditiveBlending,
  BufferAttribute,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Material,
} from "three"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { carIn } from "@/src/game/sim/spotter/ways"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import { lump } from "@/src/shared/render/bodies"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { block, join, post } from "@/src/shared/render/shapes"

/* What goes on along the ways: the car, and the animals. Both face along x as they are made. */

/** How a body is turned that goes that way. */
const turnOf = (way: number) => (-way / TURN) * 2 * Math.PI
/** How much of the way to where it is now something is drawn on, after so long. */
const shareIn = (seconds: number) => 1 - Math.exp(-22 * seconds)

/** Old, brown with rust, and dark inside. */
export const createCar = (material: Material) => {
  const group = new Group()
  const [rust, dark, glass] = [0x6e4632, 0x1c1a1e, 0x0b0d12]
  const wheels = [-1.25, 1.2].flatMap((x) =>
    [-0.86, 0.7].map((z) =>
      block({ x: x - 0.33, z, width: 0.66, depth: 0.16 }, 0, 0.62, dark, 0.2),
    ),
  )
  const shape = join([
    ...wheels,
    block({ x: -2.05, z: -0.85, width: 4.1, depth: 1.7 }, 0.3, 0.52, rust, 0.1),
    block(
      { x: -1.75, z: -0.74, width: 2.5, depth: 1.48 },
      ...([0.8, 0.48, glass, 0.12] as const),
    ),
    block(
      { x: -1.6, z: -0.68, width: 2.1, depth: 1.36 },
      ...([1.26, 0.08, 0x5a3828, 0.03] as const),
    ),
    block(
      { x: 2, z: -0.8, width: 0.12, depth: 1.6 },
      ...([0.32, 0.16, 0x8a8078, 0.03] as const),
    ),
  ])
  group.add(readyMesh(shape, material, "car", { casts: true }))
  // Light in the middle, and none at the edge
  const disc = new CircleGeometry(1, 28).rotateX(-Math.PI / 2)
  const light = new Float32Array(disc.attributes.position.count * 3)
  light.fill(1, 0, 3)
  disc.setAttribute("color", new BufferAttribute(light, 3))
  const lampShape = new CircleGeometry(0.15, 12).rotateY(Math.PI / 2)
  const lampLook = new MeshBasicMaterial({ color: 0xfff2c8 })
  const backLook = new MeshBasicMaterial({ color: 0xff2a18 })
  const beamLook = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    ...{ color: 0xe0b870, opacity: 0.42, vertexColors: true },
  })
  for (const z of [-0.58, 0.58]) {
    const lamp = new Mesh(lampShape, lampLook)
    lamp.position.set(2.14, 0.62, z)
    const back = new Mesh(lampShape, backLook)
    back.position.set(-2.07, 0.62, z)
    back.rotation.y = Math.PI
    // What each throws on the ground, brightest where both meet
    for (const [far, long, wide] of [
      [5, 3.4, 1.7],
      [7.4, 6, 3],
    ]) {
      const beam = new Mesh(disc, beamLook)
      beam.position.set(far, 0.06 + far / 1000, z * 1.4)
      beam.scale.set(long, 1, wide)
      beam.frustumCulled = false
      group.add(beam)
    }
    group.add(lamp, back)
  }
  let at: Readonly<{ x: number; y: number }> | null = null
  return {
    group,
    show(state: SpotterState, seconds: number) {
      const car = carIn(state)
      group.visible = car !== null
      if (!car) return void (at = null)
      const from = at ?? car
      const share = shareIn(seconds)
      at = {
        x: from.x + (car.x - from.x) * share,
        y: from.y + (car.y - from.y) * share,
      }
      const now = performance.now() / 1000
      group.position.set(
        at.x / TILE,
        0.02 + 0.02 * Math.sin(now * 23),
        at.y / TILE,
      )
      group.rotation.y = turnOf(car.way) + 0.012 * Math.sin(now * 3)
      group.updateMatrixWorld(true)
    },
    dispose() {
      for (const each of [shape, disc, lampShape, lampLook, backLook, beamLook])
        each.dispose()
    },
  }
}

/** Something like a deer, that looks up now and then. */
export const createAnimals = (material: Material) => {
  const group = new Group()
  const [fur, pale, dark] = [0x8a6244, 0xd8c8b0, 0x3a2a20]
  const body = join([
    lump([0, 0.86, 0], [0.52, 0.24, 0.2], fur),
    lump([-0.48, 0.94, 0], [0.12, 0.13, 0.12], pale),
    ...[-0.34, 0.32].flatMap((x) =>
      [-0.11, 0.11].map((z) => post({ x, z }, 0.05, 0.03, 0, 0.78, dark)),
    ),
  ])
  const head = join([
    lump([0.12, 0.24, 0], [0.12, 0.3, 0.09], fur),
    lump([0.3, 0.5, 0], [0.2, 0.1, 0.09], fur),
    lump([0.1, 0.62, 0.12], [0.05, 0.12, 0.03], pale),
    lump([0.1, 0.62, -0.12], [0.05, 0.12, 0.03], pale),
  ])
  const all = Array.from({ length: HUNT.animals.many }, () => {
    const one = new Group()
    const neck = readyMesh(head, material, "animal", { casts: true })
    neck.position.set(0.38, 0.92, 0)
    one.add(readyMesh(body, material, "animal", { casts: true }), neck)
    group.add(one)
    return { one, neck, at: null as Readonly<{ x: number; y: number }> | null }
  })
  return {
    group,
    show({ hunt, step }: SpotterState, seconds: number) {
      const now = performance.now() / 1000
      all.forEach((each, i) => {
        const animal = hunt.animals[i]
        each.one.visible = animal !== undefined
        if (!animal) return void (each.at = null)
        const { since, way } = animal
        // It isn't seen to go where it is next.
        const share = since === undefined ? 1 : shareIn(seconds)
        const from = each.at ?? animal
        each.at = {
          x: from.x + (animal.x - from.x) * share,
          y: from.y + (animal.y - from.y) * share,
        }
        const isRunning = since !== undefined
        const leaps = isRunning ? Math.abs(Math.sin((step - since) * 0.42)) : 0
        const { one, neck } = each
        one.position.set(each.at.x / TILE, leaps * 0.55, each.at.y / TILE)
        one.rotation.y = way === undefined ? i * 2.4 : turnOf(way)
        // It feeds, until it hears something.
        const looksUp = Math.sin(now * 0.7 + i * 1.9) > -0.1
        neck.rotation.z = isRunning ? -0.35 : looksUp ? 0 : -1.9
        one.updateMatrixWorld(true)
      })
    },
    dispose() {
      body.dispose()
      head.dispose()
    },
  }
}
