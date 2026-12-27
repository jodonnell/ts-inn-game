import {
  AdditiveBlending,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import { MILL_ROAD } from "@/src/outside/town/sim/map/forest"
import type { HouseId } from "@/src/outside/town/sim/map/kinds"
import { HIGHWAY } from "@/src/outside/town/sim/map/lakeside"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { mess, PAINT, type Tools } from "./building"
import type { Life, Moment } from "./life"
import { createMason, type Mason } from "./mason"

/*
 * What goes on by itself at the diner, the pumps and the crossing, as if there still were
 * guests. Nothing of it is of any matter to the rules.
 */

/** The empty crossing, where the logging road comes down to the highway. */
export const CROSSING = {
  x: MILL_ROAD.x + MILL_ROAD.width / 2,
  z: ROADSIDE.lakeside.y + HIGHWAY.y + HIGHWAY.depth / 2,
}
/** So high its light hangs, by the wire between two posts. */
export const HANGS = 4.9

const houseOf = (id: HouseId) => ROADSIDE.houses.find((each) => each.id === id)!
const DINER = houseOf("diner")
const CANOPY = houseOf("canopy")
/** Where coffee has been poured: on the counter, and on the tables of the booths. */
const CUPS = ROADSIDE.things.flatMap(({ kind, x, y, width, depth }) =>
  kind === "lunchCounter"
    ? [0.12, 0.37, 0.62, 0.84].map((by) => ({
        ...{ x: x + by * width, y: 1.12, z: y + depth * 0.7 },
      }))
    : kind === "boothTable"
      ? [{ x: x + width * 0.3, y: 0.92, z: y + depth * 0.4 }]
      : [],
)
const PUFFS = 4
/** Seconds that a puff is seen for */
const LASTS = 2.6
const MOTHS = 26
/** How much of them is seen at night. By day there are none. */
const MOTHS_SEEN = 0.8

/** Its three lamps look both ways. Only the amber one still goes. */
const trafficLight = ({ m, shine }: Tools) => {
  m.with({ gloss: 0.6 }, () => {
    m.box([0, -1.4, 0], [0.42, 1.14, 0.42], 0xb98f2c, { soft: 0.06 })
    m.post([0, -0.3, 0], 0.03, 0.3, PAINT.iron)
  })
  for (const [i, color] of [0x31513a, 0xffa020, 0x5a2420].entries())
    m.with(i === 1 ? { glow: 3, channel: "dying" } : { gloss: 1 }, () => {
      const high = -1.18 + i * 0.35
      m.ball([0, high, 0.21], [0.13, 0.13, 0.06], color, 10, 6)
      m.ball([0.21, high, 0], [0.06, 0.13, 0.13], color, 10, 6)
    })
  shine([0, -2.2, 0], 0xffa020, 1.6, 7, { channel: "dying" })
}

const fan = ({ m }: Tools) => {
  m.post([0, 0, 0], 0.03, 0.4, PAINT.iron)
  m.post([0, -0.06, 0], 0.13, 0.12, 0xc9a86a)
  for (const turn of [0, 1, 2, 3])
    m.at({ turn }, () =>
      m.box([0.62, -0.02, 0], [0.95, 0.025, 0.2], 0x7a5236, { soft: 0.01 }),
    )
}

export const createRoadsideLife = (
  material: Material,
  toolsOf: (m: Mason) => Tools,
  /** For what shines, to be seen wherever one looks */
  lit = material,
): Life => {
  const group = new Group()
  const mine: { dispose: () => void }[] = []
  const meshOf = (
    name: string,
    make: (tools: Tools) => void,
    own = material,
  ) => {
    const m = createMason({ isWhole: true })
    make(toolsOf(m))
    const shape = m.finish()!
    const mesh = new Mesh(shape, own)
    mesh.name = name
    mine.push(shape)
    group.add(mesh)
    return mesh
  }
  const many = (
    name: string,
    count: number,
    shape: BufferGeometry,
    own: Material,
  ) => {
    const mesh = new InstancedMesh(shape, own, count)
    mesh.name = name
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mine.push(shape, own, mesh)
    group.add(mesh)
    return mesh
  }
  // Made where it hangs, for its light to fall there, and then moved to turn about its wire
  const light = meshOf(
    "traffic light",
    (tools) => tools.m.at({ ...CROSSING, y: HANGS }, () => trafficLight(tools)),
    lit,
  )
  light.geometry.translate(-CROSSING.x, -HANGS, -CROSSING.z)
  light.position.set(CROSSING.x, HANGS, CROSSING.z)
  const blades = meshOf("fan", fan)
  blades.castShadow = true
  blades.position.set(
    ...([DINER.x + DINER.width / 2, 2.35, DINER.y + 9.4] as const),
  )
  const steam = many(
    ...(["steam", CUPS.length * PUFFS, new SphereGeometry(1, 7, 5)] as const),
    new MeshBasicMaterial({
      ...{ color: 0xd8c8d0, transparent: true, opacity: 0.16 },
      depthWrite: false,
    }),
  )
  const mothLook = new MeshBasicMaterial({
    ...{ color: 0xeaf4ff, transparent: true, opacity: MOTHS_SEEN },
    ...{ blending: AdditiveBlending, depthWrite: false, side: 2 },
  })
  const moths = many(
    ...(["moths", MOTHS, new PlaneGeometry(0.09, 0.06), mothLook] as const),
  )

  const place = new Matrix4()
  const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()]
  const angles = new Euler()
  const still = new Quaternion()

  const showSteam = (time: number) => {
    CUPS.forEach((cup, i) => {
      for (let by = 0; by < PUFFS; by += 1) {
        const age = (time / LASTS + by / PUFFS + mess(i)) % 1
        at.set(
          cup.x + Math.sin(time * 1.3 + i + age * 4) * 0.05 * age,
          cup.y + age * 0.55,
          cup.z + Math.cos(time * 0.9 + i) * 0.04 * age,
        )
        const wide = (0.03 + age * 0.07) * Math.min(1, (1 - age) * 3)
        size.set(wide, wide * 1.7, wide)
        steam.setMatrixAt(i * PUFFS + by, place.compose(at, still, size))
      }
    })
    steam.instanceMatrix.needsUpdate = true
  }
  const showMoths = (time: number) => {
    for (let i = 0; i < MOTHS; i += 1) {
      // Each goes round a lamp of its own, and never the same way twice.
      const lamp = [3, 7.5, 12][i % 3]
      const row = [1.8, 5.2][i % 2]
      const own = time * (1.4 + mess(i) * 1.6) + i * 9
      const wide = 0.35 + 0.55 * Math.abs(Math.sin(time * 0.6 + i * 3))
      at.set(
        CANOPY.x + lamp + Math.sin(own) * wide,
        2.1 + mess(i + 30) * 0.7 + 0.3 * Math.sin(own * 0.7),
        CANOPY.y + row + Math.cos(own * 1.3) * wide,
      )
      turned.setFromEuler(angles.set(Math.sin(time * 31 + i) * 1.1, own, 0.4))
      moths.setMatrixAt(i, place.compose(at, turned, size.set(1, 1, 1)))
    }
    moths.instanceMatrix.needsUpdate = true
  }

  return {
    group,
    show({ time, wind, day }: Moment) {
      blades.rotation.y = time * 1.9
      light.rotation.z = Math.sin(time * 1.15) * 0.1 * wind
      light.rotation.x = Math.sin(time * 0.83 + 1) * 0.07 * wind
      showSteam(time)
      mothLook.opacity = MOTHS_SEEN * (1 - day)
      if (day < 1) showMoths(time)
    },
    dispose() {
      for (const each of mine) each.dispose()
    },
  }
}
