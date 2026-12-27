import { mixed } from "@/src/shared/render/shapes"
import { PAINT, type Tools } from "./building"
import type { Vec } from "./mason"

/* What people travel with: suitcases, and wheels. */

const P = PAINT

/** A suitcase that stands, or lies if it is `flat`. */
export const suitcase = (
  { m }: Tools,
  [x, y, z]: Vec,
  color: number,
  { size = 1, turn = 0, isFlat = false } = {},
) =>
  m.at({ x, y, z, turn, size }, () => {
    const [w, h, d] = isFlat ? [0.7, 0.24, 0.5] : [0.7, 0.5, 0.24]
    m.with({ gloss: 0.4 }, () =>
      m.box([0, 0, 0], [w, h, d], color, { soft: 0.06 }),
    )
    const dark = mixed(color, 0x1a1420, 0.45)
    for (const side of [-0.2, 0.2])
      m.box([side, -0.002, 0], [0.07, h + 0.012, d + 0.016], dark, {
        soft: 0.02,
      })
    if (isFlat) m.box([0, h * 0.4, d / 2 + 0.02], [0.2, 0.05, 0.05], P.brass)
    else
      m.rod(
        [
          [-0.1, h, 0],
          [-0.08, h + 0.09, 0],
          [0.08, h + 0.09, 0],
          [0.1, h, 0],
        ],
        0.02,
        dark,
        4,
      )
  })

/** Along x, with its outside to the south. */
export const wheelAt = ({ m }: Tools, [x, y, z]: Vec, r: number, wide = 0.2) =>
  m.at({ x, y, z }, () => {
    const at = (i: number, by: number): Vec => {
      const a = (i / 10) * 2 * Math.PI
      return [Math.sin(a) * by, r + Math.cos(a) * by, 0]
    }
    for (let i = 0; i < 10; i += 1) {
      const [a, b, c, e] = [at(i, r), at(i + 1, r), at(i, 0), at(i + 1, 0)]
      const out = (v: Vec, by: number): Vec => [v[0], v[1], by]
      m.patch(
        [
          out(a, wide / 2),
          out(c, wide / 2),
          out(e, wide / 2),
          out(b, wide / 2),
        ],
        i % 2 ? 0x8a8f9c : 0x7c818f,
      )
      m.patch(
        [
          out(a, -wide / 2),
          out(a, wide / 2),
          out(b, wide / 2),
          out(b, -wide / 2),
        ],
        P.rubber,
      )
    }
  })
