import {
  BufferAttribute,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
} from "three"
import { createYardCamera } from "@/src/outside/combat/render/yard/camera"

/** From the middle of a puff to its edge, in so many rings. */
const RINGS = 7
/** So many times its size it is before where it seems to be. */
const NEARER = 0.85

/** A round thing that is thick in the middle and nothing at its edge. */
const softShape = () => {
  const shape = new RingGeometry(0, 1, 20, RINGS)
  const { count } = shape.getAttribute("position")
  const place = shape.getAttribute("position")
  const colors = new Float32Array(count * 4).fill(1)
  for (let i = 0; i < count; i += 1) {
    const far = Math.min(1, Math.hypot(place.getX(i), place.getY(i)))
    colors[i * 4 + 3] = (1 - far * far) ** 2
  }
  return shape.setAttribute("color", new BufferAttribute(colors, 4))
}

/** So many soft puffs, that always face who looks, all in one drawing. */
export const createPuffs = (many: number, color: number) => {
  const shape = softShape()
  const look = new MeshBasicMaterial({
    ...{ color, transparent: true, depthWrite: false, vertexColors: true },
  })
  const mesh = new InstancedMesh(shape, look, many)
  mesh.frustumCulled = false
  const matrix = new Matrix4()
  const place = new Vector3()
  const scale = new Vector3()
  // The camera never turns.
  const { quaternion } = createYardCamera()
  const towards = new Vector3(0, 0, 1).applyQuaternion(quaternion)
  const shade = new Color()
  return {
    mesh,
    /** This one goes there, in tiles from the middle of the mesh, and is so bright, up to 1. */
    put(
      i: number,
      { x, y, z }: Readonly<{ x: number; y: number; z: number }>,
      size: number,
      bright = 1,
    ) {
      // Nearer to who looks, or the ground would cut off its lower edge. It is seen at the same spot.
      place.set(x, y, z).addScaledVector(towards, size * NEARER)
      matrix.compose(place, quaternion, scale.setScalar(size))
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, shade.setScalar(bright))
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    },
    /** How thick all of it is, up to 1. */
    thicken: (opacity: number) => void (look.opacity = opacity),
    dispose() {
      mesh.dispose()
      shape.dispose()
      look.dispose()
    },
  }
}
