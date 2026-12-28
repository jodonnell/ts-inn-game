import { Color, Group, Mesh, MeshBasicMaterial, type Material } from "three"
import { SIGN } from "@/src/outside/town/sim/map/lakeside"
import type { HomeLook } from "./homeLook"
import { NEON } from "./lakesideThings"

/*
 * The inn's own neon sign, at the road. It is larger than at the inn's door, and is seen in
 * the dark by who looks elsewhere.
 */

/** So much larger, and its tubes so bright. */
const SIZE = 1.6
const BRIGHT = { on: 3.4, off: 0.12 }

export const createHomeSign = (
  look: HomeLook,
  material: Material,
  /** Where the corner is of all that is by the lake. */
  corner: Readonly<{ x: number; y: number }>,
) => {
  const group = new Group()
  group.name = "neon sign"
  group.position.set(
    ...([corner.x + SIGN.x + SIGN.width / 2, 0] as const),
    corner.y + SIGN.y + SIGN.depth / 2,
  )
  group.scale.setScalar(SIZE)
  const { board, ...words } = look.sign()
  const stands = new Mesh(board, material)
  stands.castShadow = true
  const tubes = {
    no: new MeshBasicMaterial(),
    vacancy: new MeshBasicMaterial(),
  }
  group.add(
    stands,
    new Mesh(words.no, tubes.no),
    new Mesh(words.vacancy, tubes.vacancy),
  )
  const red = new Color(NEON)
  return {
    group,
    /** Which word is lit, if it has power, and how bright neon is just now. */
    show(isFull: boolean, flick: number, isDark = false) {
      const lit = (is: boolean) =>
        is && !isDark ? BRIGHT.on * flick : BRIGHT.off
      tubes.no.color.copy(red).multiplyScalar(lit(isFull))
      tubes.vacancy.color.copy(red).multiplyScalar(lit(!isFull))
    },
    dispose() {
      for (const each of [board, words.no, words.vacancy]) each.dispose()
      for (const each of Object.values(tubes)) each.dispose()
    },
  }
}
