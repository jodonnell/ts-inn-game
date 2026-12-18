import { Raycaster, Vector3, type Object3D } from "three"
import { createCamera } from "@/src/render/camera"
import type { SpacePoint } from "@/src/render/space"

/**
 * The name of what a player sees when they look at a point in 3D: the thing
 * nearest to the camera there, which may be in front of the point or behind it.
 */
export const seenAt = (scene: Object3D, { x, y, z }: SpacePoint) =>
  hitAt(scene, { x, y, z })?.object.name

/** Whether nothing that is shown hides a point from the camera. */
export const isInSight = (scene: Object3D, point: SpacePoint) => {
  const hit = hitAt(scene, point)
  return !hit || hit.distance > hit.toPoint - 0.001
}

const AWAY = 50

const hitAt = (scene: Object3D, { x, y, z }: SpacePoint) => {
  scene.updateMatrixWorld()
  const towards = createCamera().position.normalize()
  const from = new Vector3(x, y, z).addScaledVector(towards, AWAY)
  // It would also find what is hidden.
  const shown: Object3D[] = []
  scene.traverseVisible((object) => shown.push(object))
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
