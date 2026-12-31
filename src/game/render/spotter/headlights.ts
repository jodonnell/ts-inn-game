import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshBasicMaterial,
} from "three"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { along, meets, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Point } from "@/src/shared/sim/places"

/*
 * What the car throws before it. On the ground the light is right where it sees, and ends at what one can
 * hide behind. Beyond that is a dim glow between the trees, which sees nobody, but tells from far away that
 * it comes.
 */

const { sees, tells } = HUNT.car

type Fan = Readonly<{ rays: number; rings: number; high: number }>
const [NEAR, FAR]: readonly Fan[] = [
  { rays: 48, rings: 3, high: 0.07 },
  { rays: 36, rings: 5, high: 1.3 },
]

/** Rays from one point, with rings across them. Each corner has a place and a light of its own. */
const createFan = ({ rays, rings, high }: Fan, color: number, name: string) => {
  const many = (rays + 1) * (rings + 1)
  const places = new BufferAttribute(new Float32Array(many * 3), 3)
  const lights = new BufferAttribute(new Float32Array(many * 3), 3)
  const corners: number[] = []
  for (let ray = 0; ray < rays; ray += 1)
    for (let ring = 0; ring < rings; ring += 1) {
      const at = ray * (rings + 1) + ring
      const next = at + rings + 1
      corners.push(at, at + 1, next, next, at + 1, next + 1)
    }
  const shape = new BufferGeometry()
  shape.setAttribute("position", places.setUsage(DynamicDrawUsage))
  shape.setAttribute("color", lights.setUsage(DynamicDrawUsage))
  shape.setIndex(corners)
  const look = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    ...{ color, vertexColors: true, side: 2 },
  })
  const mesh = new Mesh(shape, look)
  mesh.name = name
  mesh.frustumCulled = false
  return {
    mesh,
    /** `farOf` is how long a ray is, and `lightOf` how bright it is so far out, all in tiles. */
    lay(
      way: number,
      half: number,
      from: number,
      farOf: (way: number) => number,
      lightOf: (far: number, side: number, way: number) => number,
    ) {
      for (let ray = 0; ray <= rays; ray += 1) {
        const side = (2 * ray) / rays - 1
        const to = way + side * half
        const angle = (to / TURN) * 2 * Math.PI
        const [x, z] = [Math.cos(angle), Math.sin(angle)]
        const most = Math.max(from, farOf(to))
        for (let ring = 0; ring <= rings; ring += 1) {
          const far = from + ((most - from) * ring) / rings
          const at = ray * (rings + 1) + ring
          places.setXYZ(at, x * far, high, z * far)
          const light = lightOf(far, side, to)
          lights.setXYZ(at, light, light, light)
        }
      }
      places.needsUpdate = lights.needsUpdate = true
    },
    dispose() {
      shape.dispose()
      look.dispose()
    },
  }
}

/** As between trunks that go by: some of it gets through, and all the time another part. */
const throughTrees = (way: number, { x, y }: Point) => {
  const by = (x + y) / TILE
  const turn = (way / TURN) * 2 * Math.PI
  const waves = Math.sin(turn * 46 + by * 0.9) + Math.sin(turn * 87 - by * 1.7)
  return Math.max(0, 0.45 + 0.35 * waves)
}

export const createHeadlights = () => {
  const group = new Group()
  const ground = createFan(NEAR, 0xffdf9c, "headlights")
  const glow = createFan(FAR, 0xe8b870, "glow")
  group.add(ground.mesh, glow.mesh)
  const seen = sees.far / TILE
  const told = tells / TILE
  return {
    group,
    /** From there that way, as it lights this town. */
    show(at: Point, way: number, map: TownMap["id"]) {
      const { sight } = arenasOf(mapOf(map)).ways
      const farOf = (to: number) => {
        const by = along(((Math.round(to) % TURN) + TURN) % TURN, sees.far)
        const end = { x: at.x + by.x, y: at.y + by.y }
        return seen * (meets(at, end, sight ?? []) ?? 1)
      }
      ground.lay(way, sees.half, 2.1, farOf, (far, side) => {
        const less = 1 - 0.74 * (far / seen)
        return 0.3 * less * (1 - 0.45 * side ** 4)
      })
      glow.lay(
        ...([way, 1.5 * sees.half, 5, () => told + 2] as const),
        (far, side, to) => {
          const comes = Math.min(1, (far - 5) / 8)
          const goes = Math.min(1, (told + 2 - far) / 12)
          const edge = 1 - side ** 2
          return 0.2 * comes * goes * edge * throughTrees(to, at)
        },
      )
      group.position.set(at.x / TILE, 0, at.y / TILE)
      group.updateMatrixWorld(true)
    },
    dispose() {
      ground.dispose()
      glow.dispose()
    },
  }
}
