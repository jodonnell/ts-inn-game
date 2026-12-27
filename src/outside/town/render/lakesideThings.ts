import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { AMBER, mess, PAINT, WARM } from "./building"
import { pineOf } from "./trees"
import type { Make } from "./streetThings"

/* What stands about the inn by the lake, and only there. */

const P = PAINT
export const MOSS = 0x5c7a3c
/** How high up the wires go from pole to pole, and how far apart they hang. */
export const WIRES = { high: 5.5, apart: [-0.75, 0, 0.75] } as const
/** The light of the inn's neon sign. */
export const NEON = 0xff2a1c

const pine: Make = ({ m }, _w, _d, seed) => {
  m.post([0, 0, 0], 0.2, 1.5, P.bark, { sides: 6 })
  for (const { up, wide, tall, lean, color } of pineOf(seed).rows)
    m.lathe(
      [lean, up, lean],
      [
        [wide, 0],
        [wide * 0.5, tall * 0.48],
        [0.05, tall],
        [0, tall * 1.03],
      ],
      color,
      8,
    )
}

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
  pine,
  campTent,
  stump({ m }, w, _d, seed) {
    const [wide, tall] = [w * 0.42, 0.3 + mess(seed) * 0.25]
    m.post([0, 0, 0], wide * 1.25, 0.12, 0x46362c, { sides: 9, top: wide })
    m.post([0, 0.08, 0], wide, tall, 0x4f3d30, { sides: 9 })
    m.lying([0, tall + 0.09, 0], [wide * 1.2, wide * 1.2], 0xa9835a, 0.5)
    m.with({ layer: "grass" }, () =>
      m.ball([-wide * 0.5, tall, wide * 0.4], [0.18, 0.1, 0.18], MOSS, 7, 4),
    )
  },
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
  pole({ m }) {
    m.with({ layer: "planks" }, () => {
      m.post([0, 0, 0], 0.13, 5.9, 0x5b4536, { sides: 7, top: 0.1 })
      m.box([0, 5.3, 0], [0.12, 0.13, 2], 0x4e3b30, { soft: 0.02 })
    })
    for (const z of WIRES.apart)
      m.post([0, WIRES.high - 0.08, z], 0.05, 0.16, 0x8fb0a8, { sides: 6 })
  },
  // High over the cars, and bent over them
  lotLamp({ m, shine }) {
    m.with({ gloss: 0.5 }, () => {
      m.post([0, 0, 0], 0.17, 0.35, 0x8f8a94, { sides: 8 })
      m.post([0, 0.3, 0], 0.06, 3.5, P.iron)
      m.box([0, 3.74, 0], [0.34, 0.12, 0.9], P.iron, { soft: 0.04 })
    })
    m.with({ glow: 3.4 }, () =>
      m.box([0, 3.66, 0], [0.38, 0.09, 0.8], AMBER, { soft: 0.02 }),
    )
    shine([0, 3.3, 0], AMBER, 2, 9)
  },
  // The board itself is the inn's own, and is handed over: see home.ts.
  neonSign({ m, shine }, w, d, seed) {
    m.with({ layer: "slabs", gloss: 0.3 }, () =>
      m.box([0, 0, 0], [w + 1, 0.16, d + 0.9], 0xb0a8ae, { soft: 0.05 }),
    )
    m.with({ layer: "grass" }, () =>
      m.box([0, 0.1, 0], [w + 0.7, 0.12, d + 0.6], 0x4d7340, { soft: 0.05 }),
    )
    for (let i = 0; i < 9; i += 1) {
      const r = 0.2 + mess(seed + i) * 0.16
      m.ball(
        [((i + 0.5) / 9 - 0.5) * (w + 0.3), 0.26, 0.42 * (i % 2 ? 1 : -1)],
        [r, r * 0.85, r],
        mixed(P.bush, 0x4b7c4a, mess(seed + i * 3)),
        7,
        5,
      )
    }
    shine([0, 2.4, 0.9], NEON, 2.4, 8, { channel: "neon" })
    shine([0, 2.4, -0.9], NEON, 2, 8, { channel: "neon" })
  },
}
