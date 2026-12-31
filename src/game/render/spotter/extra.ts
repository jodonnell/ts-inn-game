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
import { boardAt } from "@/src/game/sim/spotter/lock"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { GADGETS, gadgetAt, KINDS } from "@/src/game/sim/spotter/places"
import { pilotIn, walkerOf } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Extra } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { block, join, post } from "@/src/shared/render/shapes"
import { createSmoke } from "./smoke"
import { createAnimals, createCar } from "./ways"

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

/** So long a trap takes to shut, in steps. */
const SHUTS = 3
/** Two jaws that lie open, and stand up once they are shut. */
const createTraps = (material: Material) => {
  const group = new Group()
  const teeth = [-0.42, -0.21, 0, 0.21, 0.42]
  const jaw = join([
    block({ x: -0.55, z: 0.42, width: 1.1, depth: 0.1 }, 0, 0.08, 0xa9927a, 0),
    block({ x: -0.55, z: 0, width: 0.1, depth: 0.5 }, 0, 0.08, 0x8a6a50, 0),
    block({ x: 0.45, z: 0, width: 0.1, depth: 0.5 }, 0, 0.08, 0x8a6a50, 0),
    ...teeth.map((x) => post({ x, z: 0.44 }, 0.05, 0.05, 0.2, 0.08, 0xd8cdb8)),
  ])
  const all = Array.from({ length: HUNT.traps.many }, () => {
    const one = new Group()
    const jaws = [0, Math.PI].map((turn) => {
      const side = new Group()
      const mesh = readyMesh(jaw, material, "trap", { casts: false })
      side.rotation.y = turn
      side.add(mesh)
      one.add(side)
      return mesh
    })
    group.add(one)
    return { one, jaws }
  })
  return {
    group,
    /** Who walks sees only those that are shut. */
    show(
      { traps, drone }: SpotterState["hunt"],
      step: number,
      isPilot: boolean,
    ) {
      const isLow = drone.up <= DRONE.reachesFrom
      all.forEach(({ one, jaws }, i) => {
        const trap = traps[i]
        one.visible =
          trap !== undefined && (trap.shut !== undefined || (isPilot && isLow))
        if (!one.visible) return
        const { x, y, shut } = trap
        const share =
          shut === undefined ? 0 : Math.min(1, (step - shut) / SHUTS)
        one.position.set(x / TILE, 0.05, y / TILE)
        for (const each of jaws) each.rotation.x = -share * 1.25
        one.updateMatrixWorld(true)
      })
    },
    dispose: () => jaw.dispose(),
  }
}

/** What the code is painted on, which glows a little: it can be read only from right before it. */
const createBoards = (material: Material) => {
  const group = new Group()
  const shape = join([
    post({ x: -0.5, z: 0 }, 0.05, 0.05, 1.3, 0, 0x5a4030),
    post({ x: 0.5, z: 0 }, 0.05, 0.05, 1.3, 0, 0x5a4030),
    block({ x: -0.75, z: -0.05, width: 1.5, depth: 0.1 }, 0.55, 0.85, 0xcfc3a4),
  ])
  const paint = new CircleGeometry(0.09, 10)
  const all = [0, 1].map(() => {
    const one = new Group()
    // Towards who looks
    one.rotation.y = Math.PI / 4
    one.add(readyMesh(shape, material, "board", { casts: false }))
    const looks = Array.from({ length: 4 }, (_, i) => {
      const look = new MeshBasicMaterial({ color: 0x9fe8d0 })
      const dab = new Mesh(paint, look)
      dab.position.set(-0.51 + i * 0.34, 0.98, 0.07)
      one.add(dab)
      return look
    })
    group.add(one)
    return { one, looks }
  })
  return {
    group,
    /** Who flies never sees any of it. */
    show(state: SpotterState, isPilot: boolean) {
      const { lock } = state.hunt
      all.forEach(({ one }, i) => {
        one.visible = lock !== null && !isPilot
        if (!lock || isPilot) return
        const { x, y } = boardAt(state, i)
        one.position.set(x / TILE, 0, y / TILE)
        one.updateMatrixWorld(true)
      })
    },
    dispose() {
      shape.dispose()
      paint.dispose()
      for (const { looks } of all) for (const each of looks) each.dispose()
    },
  }
}

/** The slow one: hardly a shape, darker than the night, and it never stands quite still. */
const createSlow = () => {
  const group = new Group()
  const shape = new SphereGeometry(1, 14, 10)
  const look = new MeshBasicMaterial({
    ...{ color: 0x050308, transparent: true, opacity: 0.6, depthWrite: false },
  })
  const lumps = [
    [0, 0.5, 0, 1.15],
    [0.35, 1.2, 0.15, 0.85],
    [-0.3, 1.7, -0.1, 0.7],
    [0.1, 2.3, 0.05, 0.5],
  ].map(([x, y, z, size], i) => {
    const mesh = new Mesh(shape, look)
    group.add(mesh)
    return { mesh, x, y, z, size, i }
  })
  let at: Point | null = null
  return {
    group,
    show(slow: Point | null, seconds: number, isPilot: boolean) {
      group.visible = isPilot && slow !== null
      if (!slow) return void (at = null)
      const share = at ? 1 - Math.exp(-9 * seconds) : 1
      const from = at ?? slow
      at = {
        x: from.x + (slow.x - from.x) * share,
        y: from.y + (slow.y - from.y) * share,
      }
      const now = performance.now() / 1000
      group.position.set(at.x / TILE, 0, at.y / TILE)
      for (const { mesh, x, y, z, size, i } of lumps) {
        const sways = Math.sin(now * (1.3 + i * 0.4) + i * 2)
        mesh.position.set(x + sways * 0.18, y, z + sways * 0.1)
        mesh.scale.setScalar(size * (1 + 0.08 * Math.sin(now * 2.1 + i)))
      }
      group.updateMatrixWorld(true)
    },
    dispose() {
      shape.dispose()
      look.dispose()
    },
  }
}

/** Of who looks this is the id: whoever flies the drone never sees it. */
export const createSpotterExtra =
  (id: string) =>
  (material: Material): Extra => {
    const group = new Group()
    const drone = createDrone(material)
    const traps = createTraps(material)
    const slow = createSlow()
    const boards = createBoards(material)
    const car = createCar(material)
    const animals = createAnimals(material)
    const smoke = createSmoke()
    group.add(car.group, animals.group, smoke.group)
    group.add(boards.group, drone.group, traps.group, slow.group)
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
        const isOut = refuge.phase === "out"
        const isPilot = pilotIn(spotted) === id
        drone.group.visible = traps.group.visible = isOut
        car.show(spotted, seconds)
        animals.show(spotted, seconds)
        smoke.show(spotted)
        boards.show(spotted, isPilot)
        traps.show(hunt, spotted.step, isPilot)
        slow.show(isOut ? hunt.slow : null, seconds, isPilot)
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
        for (const each of [drone, traps, slow, boards, car, animals, smoke])
          each.dispose()
        for (const { look } of waves) look.dispose()
        for (const each of [ring, glow]) each.dispose()
      },
    }
  }
