import type { Object3D } from "three"
import type { Figure } from "@/src/shared/render/figures"
import { UNDER_ARM } from "./holding"
import { LAPTOP_AT } from "./seatPoses"
import { BODY } from "@/src/shared/render/stance"

/** The same laptop, of which only one is seen at a time. */
export type Laptop = Readonly<Record<"open" | "shut", Object3D>>

/**
 * Puts a laptop on the knees of someone who sits in the lobby, open towards them,
 * and under their left arm as they walk, where it goes along with their chest.
 */
export const placeLaptop = ({ mesh, body }: Figure, laptop: Laptop) => {
  const { open, shut } = laptop
  const { x, y, z, tip } = LAPTOP_AT
  open.position.set(x, y, z)
  open.rotation.set(tip, Math.PI / 2, 0, "XYZ")
  mesh.add(open)
  placeUnderArm({ body }, shut)
}

/** Has something flat under their left arm, where it goes along with their chest. */
export const placeUnderArm = ({ body }: Pick<Figure, "body">, it: Object3D) => {
  it.position.set(UNDER_ARM.x, UNDER_ARM.y - BODY.hip.y, UNDER_ARM.z)
  body.add(it)
}
