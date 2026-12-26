import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  Ray,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three"
import { createCamera, flatten } from "@/src/shared/render/camera"
import { PATTERNS, type Pattern } from "@/src/shared/render/patterns"
import type { SpacePoint } from "@/src/shared/render/space"

/**
 * The name of what a player sees when they look at a point in 3D: the thing
 * nearest to the camera there, which may be in front of the point or behind it.
 */
export const seenAt = (scene: Object3D, { x, y, z }: SpacePoint) =>
  hitAt(scene, { x, y, z })?.object.name

/** Whether one sees through a thing, as through a door before someone. */
export const isSeeThrough = (object: Object3D) =>
  object instanceof Mesh &&
  object.material instanceof MeshLambertMaterial &&
  object.material.transparent &&
  object.material.opacity < 0.5

/**
 * The leaves and frames of doors in low walls, taller than those. One sees through
 * them while they are shut and hide someone, so that depends on who is where.
 */
export const standingPartsOf = (scene: Object3D) => {
  const parts: Mesh[] = []
  scene.updateMatrixWorld()
  scene.traverse((frame) => {
    if (!(frame instanceof Mesh) || frame.name !== "frame") return
    parts.push(frame)
    // Its door is on a hinge at one side of it.
    const around = new Box3().setFromObject(frame).expandByScalar(0.1)
    const inRoom = frame.parent!.name ? frame.parent!.parent! : frame.parent!
    for (const pivot of inRoom.children) {
      const isDoor = pivot.name.startsWith("door ")
      const hinge = pivot.getWorldPosition(new Vector3())
      if (!isDoor || !around.containsPoint(hinge)) continue
      pivot.traverse((each) => {
        if (each instanceof Mesh) parts.push(each)
      })
    }
  })
  return parts
}

/** The same, through doors that are seen through. */
export const seenPastDoorsAt = (scene: Object3D, point: SpacePoint) =>
  hitAt(scene, point, (object) => !isSeeThrough(object))?.object.name

/** Whether nothing that is shown hides a point from the camera. */
export const isInSight = (scene: Object3D, point: SpacePoint) => {
  const hit = hitAt(scene, point, (object) => !isSeeThrough(object))
  return !hit || hit.distance > hit.toPoint - 0.001
}

type Triangle = readonly [Vector3, Vector3, Vector3]

/**
 * Answers the same as `isInSight`, but quickly for thousands of points of a
 * scene that stays as it is. It sorts every triangle by the square tiles of the
 * screen that it may cover, so each point is checked only against those there.
 */
export const createSight = (scene: Object3D) => {
  scene.updateMatrixWorld()
  const tiles = new Map<string, Triangle[]>()
  const add = (triangle: Triangle) => {
    const seen = triangle.map(flatten)
    const [xs, ys] = [seen.map(({ x }) => x), seen.map(({ y }) => y)]
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x += 1) {
      for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y += 1) {
        const tile = tiles.get(`${x},${y}`)
        if (tile) tile.push(triangle)
        else tiles.set(`${x},${y}`, [triangle])
      }
    }
  }
  scene.traverseVisible((object) => {
    if (!(object instanceof Mesh) || isSeeThrough(object)) return
    // What is only light in the air says that nothing hits it.
    if (object.raycast !== Mesh.prototype.raycast) return
    const { index, attributes } = object.geometry
    const corner = (i: number) =>
      new Vector3()
        .fromBufferAttribute(attributes.position, index ? index.getX(i) : i)
        .applyMatrix4(object.matrixWorld)
    const { count } = index ?? attributes.position
    for (let i = 0; i < count; i += 3) {
      add([corner(i), corner(i + 1), corner(i + 2)])
    }
  })

  const towards = createCamera().position.normalize()
  return (point: SpacePoint) => {
    const { x, y } = flatten(point)
    const from = new Vector3(point.x, point.y, point.z)
    const ray = new Ray(from.addScaledVector(towards, 0.001), towards)
    const here = tiles.get(`${Math.floor(x)},${Math.floor(y)}`) ?? []
    // Only fronts hide anything, and from here they are seen from behind.
    return !here.some(([a, b, c]) =>
      ray.intersectTriangle(c, b, a, true, new Vector3()),
    )
  }
}

/** A hundredth of a tile, far less than anything that could hide a head */
const HAIR = 0.01

/**
 * Whether a point, or one a hair beside it, is in sight. A point right on the
 * edge or corner of something, or whose ray just grazes one, is hidden or not
 * as rounding decides, which changes as the inn moves. Something that hides a
 * head hides the points around it too.
 */
export const nearlyInSight =
  (isSeen: (point: SpacePoint) => boolean) => (point: SpacePoint) =>
    [
      [0, 0],
      [HAIR, 0],
      [-HAIR, 0],
      [0, HAIR],
      [0, -HAIR],
    ].some(([x, z]) => isSeen({ ...point, x: point.x + x, z: point.z + z }))

const AWAY = 50

const hitAt = (
  scene: Object3D,
  { x, y, z }: SpacePoint,
  counts: (object: Object3D) => boolean = () => true,
) => {
  scene.updateMatrixWorld()
  const towards = createCamera().position.normalize()
  const from = new Vector3(x, y, z).addScaledVector(towards, AWAY)
  // It would also find what is hidden.
  const shown: Object3D[] = []
  scene.traverseVisible((object) => {
    if (counts(object)) shown.push(object)
  })
  const [hit] = new Raycaster(from, towards.negate()).intersectObjects(
    shown,
    false,
  )
  return hit && { ...hit, toPoint: AWAY }
}

/** The names of everything that is shown, in alphabetical order. */
export const shownIn = (scene: Object3D) => {
  const names: string[] = []
  scene.traverseVisible((object) => {
    if (object.name) names.push(object.name)
  })
  return names.sort()
}

/** Every way that the surface of a shape is covered: the pattern, and its gloss. */
export const coversOf = (shape: BufferGeometry) => {
  const surface = shape.getAttribute("surface")
  const covers = new Map<string, { pattern: Pattern; gloss: number }>()
  for (let i = 0; i < surface.count; i += 1) {
    const cover = { pattern: PATTERNS[surface.getZ(i)], gloss: surface.getW(i) }
    covers.set(JSON.stringify(cover), cover)
  }
  return [...covers.values()]
}
