import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { HOUSE_LOOKS } from "./looks"
import type { Vec } from "./mason"

/* What the wind and the years have left on the roof over the pumps, which the camera sees all of. */

const TOP = HOUSE_LOOKS.canopy.floors[0] + 0.02
const [NEEDLES, WATER, STAIN] = [0x6e5638, 0x26344e, 0x59606e]

/** All of it is of the house's `part`, to go away with the roof. */
export const layOnCanopy = (
  { m }: Pick<Tools, "m">,
  { x, y, width, depth }: Piece,
  part: number,
) =>
  m.with({ house: part }, () => {
    const at = (byX: number, byZ: number): readonly [number, number] => [
      x + 0.7 + byX * (width - 1.4),
      y + 0.7 + byZ * (depth - 1.4),
    ]
    // The seams of its sheets
    for (let along = 2.5; along < width - 1; along += 2.5)
      m.box([x + along, TOP, y + depth / 2], [0.07, 0.04, depth - 0.8], STAIN, {
        soft: 0,
      })
    // Rain that doesn't run off any more, and rust where it stood before
    for (const [byX, byZ, size] of [
      [0.2, 0.75, 1],
      [0.62, 0.3, 0.8],
    ] as const) {
      const [cx, cz] = at(byX, byZ)
      const round = (far: number, high: number, color: number, gloss: number) =>
        m.with({ gloss }, () => {
          for (let i = 0; i < 14; i += 1) {
            const edge = (by: number): Vec => {
              const way = ((by % 14) / 14) * Math.PI * 2
              const wide =
                far * size * (0.8 + mess((by % 14) + byX * 90) * 0.35)
              return [
                cx + Math.sin(way) * wide,
                TOP + high,
                cz + Math.cos(way) * wide * 0.65,
              ]
            }
            const middle: Vec = [cx, TOP + high, cz]
            m.patch([middle, edge(i), edge(i + 1), middle], color)
          }
        })
      round(1.15, 0.045, 0x7a5a48, 0)
      round(0.9, 0.05, WATER, 1)
    }
    // Needles, blown up against its edges
    for (let i = 0; i < 46; i += 1) {
      const isBack = i % 3 === 0
      const [px, pz] = at(
        isBack ? mess(i) : mess(i) ** 3 * 0.3,
        isBack ? mess(i + 60) ** 2 * 0.2 : mess(i + 60),
      )
      m.lying(
        [px, TOP + 0.052, pz],
        [0.28 + mess(i + 9) * 0.3, 0.05],
        mixed(NEEDLES, 0x4a5a36, mess(i + 20)),
        mess(i + 30) * 4,
      )
    }
    // A branch that a storm has put there
    const [bx, bz] = at(0.78, 0.68)
    const along = (far: number, side = 0): Vec => [
      bx + far * 0.9 + side * 0.35,
      TOP + 0.1,
      bz - far * 0.35 + side * 0.9,
    ]
    m.rod([along(-1), along(0), along(1)], 0.05, PAINT.bark, 5)
    for (let i = 0; i < 7; i += 1)
      for (const side of [-1, 1]) {
        const far = -0.7 + i * 0.27
        m.flap(
          along(far),
          along(far + 0.22),
          along(far + 0.3, side * (0.62 - i * 0.05)),
          mixed(0x2f5a44, 0x476e4a, mess(i + side)),
        )
      }
    // The box that keeps the tubes humming, and a ball that no child came back for
    const [hx, hz] = at(0.42, 0.62)
    m.box([hx, TOP, hz], [1.1, 0.5, 0.8], 0x8a90a0, { soft: 0.05 })
    for (let i = 0; i < 4; i += 1)
      m.box(
        [hx, TOP + 0.1 + i * 0.09, hz + 0.41],
        [0.9, 0.04, 0.02],
        PAINT.dark,
        {
          soft: 0,
        },
      )
    const [gx, gz] = at(0.9, 0.15)
    m.ball([gx, TOP + 0.2, gz], [0.19, 0.19, 0.19], 0xc8463a, 10, 7)
  })
