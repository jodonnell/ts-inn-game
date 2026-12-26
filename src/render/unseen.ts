import type { Object3D } from "three"

/**
 * Has three.js leave alone where the parts of this are for as long as it isn't shown. It
 * works that out for all things of a scene in each picture, whether anybody sees them or
 * not. Once this is shown again, it is worked out before it is drawn.
 */
export const restUnseen = (object: Object3D) => {
  const update = object.updateMatrixWorld
  object.updateMatrixWorld = (force) => {
    if (object.visible) update.call(object, force)
  }
}
