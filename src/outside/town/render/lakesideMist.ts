import {
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import { mess } from "./building"

/*
 * Mist that lies in banks over the lake and between the trunks, and drifts. It is thin, and
 * lower than whoever walks there. There is none on the lot.
 */

type Bank = Readonly<{ x: number; z: number; wide: number }>
const banks = (
  many: number,
  seed: number,
  [x, z, width, depth]: readonly [number, number, number, number],
  wide: number,
): readonly Bank[] =>
  Array.from({ length: many }, (_, i) => ({
    x: x + mess(seed + i * 3) * width,
    z: z + mess(seed + i * 3 + 1) * depth,
    wide: wide * (0.75 + mess(seed + i * 3 + 2) * 0.5),
  }))
/** From the lakeside's corner */
const BANKS: readonly Bank[] = [
  ...banks(20, 11, [28, 47, 92, 14], 6.5),
  ...banks(5, 87, [30, 36, 24, 6], 4),
  ...banks(9, 140, [12, 13, 12, 17], 3.6),
  ...banks(13, 210, [104, 13, 18, 30], 3.6),
]
const SIDES = 20
const RINGS = 5

/** A round bank, thick in its middle and nothing at its edge. */
const bankShape = () => {
  const places: number[] = []
  const colors: number[] = []
  const corners: number[] = []
  for (let ring = 0; ring <= RINGS; ring += 1)
    for (let side = 0; side < SIDES; side += 1) {
      const [angle, far] = [(side / SIDES) * 2 * Math.PI, ring / RINGS]
      places.push(Math.sin(angle) * far, 0, Math.cos(angle) * far)
      colors.push(1, 1, 1, (1 - far * far) ** 2)
      if (ring === RINGS) continue
      const [a, b] = [ring * SIDES + side, ring * SIDES + ((side + 1) % SIDES)]
      corners.push(a, a + SIDES, b + SIDES, a, b + SIDES, b)
    }
  const shape = new BufferGeometry()
  shape.setAttribute("position", new Float32BufferAttribute(places, 3))
  shape.setAttribute("color", new Float32BufferAttribute(colors, 4))
  shape.setIndex(corners)
  return shape
}

/** Banks among the trees of all other woods, well away from houses. */
const banksIn = ({ houses, places }: Pick<Plan, "houses" | "places">) =>
  places
    .filter(({ id }) => id === "forest")
    .flatMap(({ area: { x, y, width, depth } }) =>
      banks(40, 400, [x + 27, y + 8, width - 34, depth - 10], 3.6),
    )
    .filter(({ x, z, wide }) =>
      houses.every(
        (house) =>
          x < house.x - wide - 1.6 ||
          x > house.x + house.width + wide + 1.6 ||
          z < house.y - wide - 0.7 ||
          z > house.y + house.depth + wide + 0.7,
      ),
    )

export const createMist = (
  corner: Readonly<{ x: number; y: number }>,
  plan: Pick<Plan, "houses" | "places"> = { houses: [], places: [] },
) => {
  const all = [
    ...BANKS.map((bank) => ({
      ...{ ...bank, x: bank.x + corner.x, z: bank.z + corner.y },
    })),
    ...banksIn(plan),
  ]
  const shape = bankShape()
  const material = new MeshBasicMaterial({
    ...{ color: 0x7488ac, vertexColors: true, transparent: true },
    ...{ opacity: 0.26, depthWrite: false },
  })
  const mesh = new InstancedMesh(shape, material, all.length)
  mesh.name = "mist"
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  const place = new Matrix4()
  const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()]
  return {
    mesh,
    /** At a time in seconds, with the wind about 1. It goes to and fro, and never far. */
    show(time: number, wind: number) {
      all.forEach(({ x, z, wide }, i) => {
        const own = time * 0.05 + i * 1.7
        const breath = 1 + 0.12 * Math.sin(own * 1.6)
        at.set(
          x + Math.sin(own) * 1.6 * wind,
          0.35 + mess(i + 400) * 0.45,
          z + Math.cos(own * 0.7) * 0.7,
        )
        size.set(wide * breath, 1, wide * 0.6 * breath)
        mesh.setMatrixAt(i, place.compose(at, turned, size))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      for (const each of [shape, material, mesh]) each.dispose()
    },
  }
}
