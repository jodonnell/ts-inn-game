import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import { CHIMNEYS } from "./homeBlocks"

/* Somebody has the stove on: smoke from the chimneys of the inn, day and night. */

const PUFFS = 9
/** Seconds that one is seen for, and how high it gets, in tiles. */
const LASTS = 5
const RISES = 2.6
/** What colour it has at night, and by day */
const [NIGHT, DAY] = [new Color(0x5c5a74), new Color(0x8a8884)]

export const createSmoke = (corner: Readonly<{ x: number; y: number }>) => {
  const shape = new SphereGeometry(1, 9, 6)
  const material = new MeshBasicMaterial({
    ...{ color: NIGHT, transparent: true, opacity: 0.17 },
    depthWrite: false,
  })
  const mesh = new InstancedMesh(shape, material, CHIMNEYS.length * PUFFS)
  mesh.name = "smoke"
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  const place = new Matrix4()
  const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()]
  return {
    mesh,
    /** At a time in seconds, with the wind about 1, from what of the inn is there. */
    show(
      time: number,
      wind: number,
      isBuilt: (part: PartId) => boolean = () => true,
    ) {
      CHIMNEYS.forEach(({ x, z, top, part }, chimney) => {
        const isThere = !part || isBuilt(part)
        for (let i = 0; i < PUFFS; i += 1) {
          const age = (time / LASTS + i / PUFFS + chimney * 0.37) % 1
          const sways = Math.sin(time * 0.8 + i * 2 + chimney) * 0.15 * age
          at.set(
            corner.x + x + age * age * 1.2 * wind + sways,
            top + 0.1 + age * RISES,
            corner.y + z + age * 0.35 + sways,
          )
          // It swells, and is gone in the end.
          const swells = (0.12 + age * 0.42) * Math.min(1, (1 - age) * 3)
          size.setScalar(isThere ? swells : 0)
          mesh.setMatrixAt(chimney * PUFFS + i, place.compose(at, turned, size))
        }
      })
      mesh.instanceMatrix.needsUpdate = true
    },
    /** From 0 at night to 1 by day. */
    lighten(day: number) {
      material.color.lerpColors(NIGHT, DAY, day)
    },
    dispose() {
      for (const each of [shape, material, mesh]) each.dispose()
    },
  }
}
