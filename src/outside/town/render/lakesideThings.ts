import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mess, PAINT, WARM } from "./building"
import { sawnStump } from "./lotThings"
import { growTree, pineOf } from "./trees"
import type { Make } from "./streetThings"

/* What stands about the inn by the lake, and only there. */

const P = PAINT
const MOSS = 0x5c7a3c

/** For two, with a ridge between two poles. Somebody left its lamp on. */
const campTent: Make = ({ m, shine }, w, d) => {
  const [half, tall] = [w / 2, 1.35]
  const [f, n] = [d / 2, -d / 2]
  const canvas = 0xa8743a
  m.with({ glow: 0.35 }, () => {
    for (const side of [1, -1] as const)
      m.patch(
        side === 1
          ? [
              [half, 0, f],
              [half, 0, n],
              [0, tall, n],
              [0, tall, f],
            ]
          : [
              [-half, 0, n],
              [-half, 0, f],
              [0, tall, f],
              [0, tall, n],
            ],
        canvas,
      )
    // Its front, with one side of it turned back
    m.flap([-half, 0, f], [0, 0, f], [0, tall, f], 0x966530)
    m.flap([0, 0, n], [-half, 0, n], [0, tall, n], canvas)
    m.flap([half * 0.55, 0, f + 0.03], [half, 0, f], [0, tall, f], 0xbb8648)
  })
  m.with({ glow: 1.5 }, () =>
    m.flap(
      [0, 0, f - 0.02],
      [half * 0.6, 0, f - 0.02],
      [0, tall, f - 0.02],
      WARM,
    ),
  )
  for (const z of [f, n]) {
    m.post([0, 0, z], 0.035, tall + 0.12, P.pale, { sides: 5 })
    for (const x of [-1, 1])
      m.rod(
        [
          [0, tall, z],
          [x * half * 0.7, 0.02, z + Math.sign(z) * 0.8],
        ],
        0.012,
        P.cream,
        3,
      )
  }
  shine([half * 0.3, 0.7, f + 0.5], WARM, 0.8, 3.5)
}

export const LAKESIDE_MAKES: Readonly<Partial<Record<ThingKind, Make>>> = {
  pine: ({ m }, _w, _d, seed) => growTree(m, pineOf(seed)),
  campTent,
  stump: sawnStump,
  log({ m }, w, _d, seed) {
    m.with({ layer: "planks" }, () =>
      m.rod(
        [
          [-w / 2, 0.27, 0],
          [w / 2, 0.24, 0.05],
        ],
        0.27,
        0x4f3d30,
        9,
      ),
    )
    // Where it was sawn through
    for (const [x, y, z] of [
      [-w / 2, 0.27, 0],
      [w / 2, 0.24, 0.05],
    ] as const)
      m.ball([x, y, z], [0.03, 0.25, 0.25], 0xa9835a, 9, 6)
    m.with({ layer: "grass" }, () => {
      for (let i = 0; i < 4; i += 1)
        m.ball(
          [(mess(seed + i) - 0.5) * w * 0.8, 0.46, 0.06],
          [0.34, 0.1, 0.2],
          MOSS,
          7,
          4,
        )
    })
  },
}
