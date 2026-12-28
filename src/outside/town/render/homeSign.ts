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
  const { board, no, vacancy } = look.sign()
  const stands = new Mesh(board, material)
  stands.castShadow = true
  const tubes = {
    no: new MeshBasicMaterial(),
    letters: vacancy.map(() => new MeshBasicMaterial()),
  }
  const wordNo = new Mesh(no, tubes.no)
  const letters = vacancy.map((shape, i) => new Mesh(shape, tubes.letters[i]))
  group.add(stands, wordNo, ...letters)
  const red = new Color(NEON)
  const paint = (tube: MeshBasicMaterial, level: number) =>
    tube.color.copy(red).multiplyScalar(level)
  return {
    group,
    /** Which word is lit, if it has power, and how bright neon is just now. */
    show(isFull: boolean, flick: number, isDark = false) {
      const lit = (is: boolean) =>
        is && !isDark ? BRIGHT.on * flick : BRIGHT.off
      for (const each of [wordNo, ...letters]) each.visible = true
      paint(tubes.no, lit(isFull))
      for (const each of tubes.letters) paint(each, lit(!isFull))
    },
    /**
     * How bright each letter of VACANCY is instead, from 0 to 1 and over. What isn't lit can't be
     * made out, so that nobody reads it before.
     */
    spell(levels: readonly number[]) {
      wordNo.visible = false
      letters.forEach((each, i) => {
        const level = levels[i] ?? 0
        each.visible = level > 0
        paint(tubes.letters[i], BRIGHT.on * level)
      })
    },
    dispose() {
      for (const each of [board, no, ...vacancy]) each.dispose()
      for (const each of [tubes.no, ...tubes.letters]) each.dispose()
    },
  }
}
