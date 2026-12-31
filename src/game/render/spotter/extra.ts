import {
  AdditiveBlending,
  BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  type Material,
} from "three"
import { DRONE, isDown } from "@/src/game/sim/spotter/drone"
import { soundsIn } from "@/src/game/sim/spotter/gadgets"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { GADGETS, gadgetAt, KINDS } from "@/src/game/sim/spotter/places"
import { pilotIn, walkerOf } from "@/src/game/sim/spotter/seats"
import { isSlowShown } from "@/src/game/sim/spotter/smoke"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Extra } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { block, join, post } from "@/src/shared/render/shapes"
import { createStores } from "@/src/game/render/refuge/stores"
import { createClues } from "./clues"
import { createLockedDoor } from "./lockedDoor"
import { createPuffs } from "./puffs"
import { createSmoke } from "./smoke"
import { createAnimals, createCar } from "./ways"

/* What the town has besides in this game: the drone, and what makes a noise. */

/** Brightest in its middle and with a rim, for one to see where it is over a lit ground as well. */
const spotOfLight = () => {
  const shape = new RingGeometry(0, 1, 48, 16).rotateX(-Math.PI / 2)
  const place = shape.getAttribute("position")
  const light = new Float32Array(place.count * 3)
  for (let i = 0; i < place.count; i += 1) {
    const far = Math.hypot(place.getX(i), place.getZ(i))
    const rim = Math.max(0, 1 - Math.abs(far - 0.9) / 0.09)
    const middle = Math.max(0, 1 - far / 0.95) ** 1.5
    light.fill(Math.min(1, middle + 0.12 + 0.55 * rim), i * 3, i * 3 + 3)
  }
  return shape.setAttribute("color", new BufferAttribute(light, 3))
}
/** How wide the light is, in tiles, and how bright, with the drone on the ground and at the top. */
const LIGHT = { wide: [1.4, 4.4], bright: [0.62, 0.26] } as const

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
  const disc = spotOfLight()
  const beamLook = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    ...{ color: 0x7fb8d8, vertexColors: true },
  })
  const beam = readyMesh(disc, beamLook, "drone light")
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
      const between = ([low, top]: readonly [number, number]) =>
        low + (top - low) * high
      beam.scale.setScalar(between(LIGHT.wide))
      // Who flies it needs none from high up, where it would hide what is there.
      const weak = isShown ? 1 : (1 - high) ** 2
      beamLook.opacity = isLying ? 0 : between(LIGHT.bright) * weak
      group.updateMatrixWorld(true)
    },
    dispose() {
      for (const each of [shape, lampShape, lampLook, disc, beamLook])
        each.dispose()
    },
  }
}

/** So long a trap takes to shut, in steps, and so long the flash of that is there. */
const [SHUTS, FLASHES] = [3, 11]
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
  // Whoever is in it can't go on, and has to see why.
  const ring = new RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2)
  const hot = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    color: 0xff7a3c,
  })
  const flash = readyMesh(ring, hot, "trap flash")
  group.add(flash)
  const flashFor = (traps: SpotterState["hunt"]["traps"], step: number) => {
    const last = traps.find(
      ({ shut }) => shut !== undefined && step - shut < FLASHES,
    )
    flash.visible = last !== undefined
    if (!last) return
    const share = Math.max(0, step - last.shut!) / FLASHES
    flash.position.set(last.x / TILE, 0.08, last.y / TILE)
    flash.scale.setScalar(0.7 + 1.5 * Math.sqrt(share))
    hot.opacity = 1 - share
    flash.updateMatrixWorld(true)
  }
  return {
    group,
    /** Who walks sees only those that are shut. */
    show(
      { traps, drone }: SpotterState["hunt"],
      step: number,
      isPilot: boolean,
    ) {
      flashFor(traps, step)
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
        // It gives a little, for as long as somebody pulls at it.
        const isPulled = shut !== undefined && step - shut < HUNT.traps.holds
        const gives = isPulled ? 0.07 * Math.sin(performance.now() / 22) : 0
        for (const each of jaws) each.rotation.x = -share * (1.25 + gives)
        one.updateMatrixWorld(true)
      })
    },
    dispose() {
      for (const each of [jaw, ring, hot]) each.dispose()
    },
  }
}

/** So much smoke clings to each lump of the slow one, and so far out. */
const WISPS = 5
/** The slow one: hardly a shape, darker than the night, and it never stands quite still. */
const createSlow = () => {
  const group = new Group()
  const shape = new SphereGeometry(1, 24, 16)
  const look = new MeshBasicMaterial({
    ...{ color: 0x050308, opacity: 0.6, transparent: true, depthWrite: false },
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
  // Paler than the night, and green, to be told from the smoke that lies there
  const clings = createPuffs(lumps.length * WISPS, 0x86c46a)
  clings.thicken(0.55)
  // Over the smoke, and its body over that, which stays dark in the middle of it
  clings.mesh.renderOrder = 1
  // Its body has no edges either, which only shows from as near as the walker is.
  const body = createPuffs(lumps.length, 0x050308)
  body.thicken(0.96)
  body.mesh.renderOrder = 2
  group.add(clings.mesh, body.mesh)
  let at: Point | null = null
  return {
    group,
    /** Who walks sees it only with smoke on it. */
    show(
      slow: Point | null,
      seconds: number,
      { isPilot, isShown }: Readonly<{ isPilot: boolean; isShown: boolean }>,
    ) {
      group.visible = (isPilot || isShown) && slow !== null
      clings.mesh.visible = body.mesh.visible = !isPilot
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
        mesh.visible = isPilot
        body.put(i, mesh.position, size * 1.3)
        for (let n = 0; n < WISPS; n += 1) {
          const turn = (n / WISPS) * 2 * Math.PI + now * (0.5 + i * 0.13) + i
          const out = size * 0.62
          const spot = {
            x: mesh.position.x + Math.cos(turn) * out,
            y: y + 0.2 * Math.sin(now * 1.7 + n * 2),
            z: mesh.position.z + Math.sin(turn) * out,
          }
          clings.put(i * WISPS + n, spot, size * 0.95, 0.75 + 0.05 * n)
        }
      }
      group.updateMatrixWorld(true)
    },
    dispose() {
      clings.dispose()
      body.dispose()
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
    const clues = createClues()
    const car = createCar(material)
    const animals = createAnimals(material)
    const smoke = createSmoke()
    const stores = createStores(material)
    const door = createLockedDoor(material)
    group.add(car.group, animals.group, smoke.group, stores.group, door.group)
    group.add(clues.group, drone.group, traps.group, slow.group)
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
        stores.show(spotted)
        door.show(spotted)
        clues.show(spotted, isPilot)
        traps.show(hunt, spotted.step, isPilot)
        slow.show(isOut ? hunt.slow : null, seconds, {
          ...{ isPilot, isShown: isSlowShown(spotted) },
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
        for (const each of [drone, traps, slow, clues, car, animals, smoke])
          each.dispose()
        stores.dispose()
        door.dispose()
        for (const { look } of waves) look.dispose()
        for (const each of [ring, glow]) each.dispose()
      },
    }
  }
