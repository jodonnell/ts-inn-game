import {
  DoubleSide,
  Group,
  MeshPhongMaterial,
  SphereGeometry,
  type Object3D,
} from "three"
import { BRIDE } from "@/src/sim/weddingParty"
import { readyMesh } from "@/src/shared/render/readyMesh"

/*
 * The veil of one of the two at a wedding. It goes along with their head.
 */

/** How large it is, how far down it hangs, and how far over the neck its middle is. */
const VEIL = { radius: 0.43, hangs: 2.3, up: 0.33, back: -0.03 }

export const createVeilView = (headOf: (id: string) => Object3D | null) => {
  const group = new Group()
  // The half of it at the back of the head
  const half = [Math.PI, Math.PI] as const
  const veil = readyMesh(
    new SphereGeometry(VEIL.radius, 20, 12, ...half, 0, VEIL.hangs),
    new MeshPhongMaterial({
      ...{ color: 0xffffff, emissive: 0x666666, side: DoubleSide },
      ...{ transparent: true, opacity: 0.7 },
    }),
    "veil",
  )
  veil.position.set(0, VEIL.up, VEIL.back)
  veil.visible = false
  group.add(veil)
  return {
    group,
    /** After the crowd, as it is on one of them. */
    show() {
      const head = headOf(BRIDE)
      const wearer = head ?? group
      if (veil.parent !== wearer) wearer.add(veil)
      veil.visible = head !== null
    },
    // Its shape is freed with all others of the scene.
    dispose: () => veil.material.dispose(),
  }
}
