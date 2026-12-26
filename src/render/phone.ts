import { Matrix4, type Object3D } from "three"
import type { Figure } from "@/src/shared/render/figures"
import { PHONE_AT } from "./bedPoses"
import { poseAt } from "./poses"

/**
 * Puts a phone in the right hand of someone, so that it is right before them as
 * they read in bed. It goes along with that hand from then on.
 */
export const putInHand = (figure: Figure, phone: Object3D) => {
  figure.hold(poseAt("readInBed", { seconds: 0, isCalm: true }))
  figure.mesh.updateMatrixWorld(true)
  const forearm = figure.forearms.right
  const { x, y, z, tip } = PHONE_AT
  phone.applyMatrix4(
    forearm.matrixWorld
      .clone()
      .invert()
      .multiply(figure.mesh.matrixWorld)
      .multiply(new Matrix4().makeTranslation(x, y, z))
      // Its screen to their face, and its top away from them
      .multiply(new Matrix4().makeRotationY(Math.PI))
      .multiply(new Matrix4().makeRotationX(tip)),
  )
  forearm.add(phone)
}
