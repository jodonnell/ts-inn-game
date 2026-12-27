import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { AMBER, mess, PAINT } from "./building"
import type { Make } from "./streetThings"

/* What stands about the inn by the lake, and only there. */

const P = PAINT
/** How high up the wires go from pole to pole, and how far apart they hang. */
export const WIRES = { high: 5.5, apart: [-0.75, 0, 0.75] } as const
/** The light of the inn's neon sign. */
export const NEON = 0xff2a1c

/** Tall and dark, and a bit crooked. */
export const pine: Make = ({ m }, _w, _d, seed) => {
  const tall = 4 + mess(seed) * 2.4
  const green = mixed(0x2f5a48, 0x1f3a44, mess(seed + 9))
  m.post([0, 0, 0], 0.17, 1.2, P.bark, { sides: 6 })
  const rows = 4
  for (let by = 0; by < rows; by += 1) {
    const wide = (1.35 - by * 0.27) * (0.85 + mess(seed + by) * 0.3)
    const lean = (mess(seed + by + 20) - 0.5) * 0.14
    m.lathe(
      [lean, 0.75 + (by * tall) / 5, lean],
      [
        [wide, 0],
        [wide * 0.5, tall * 0.16],
        [0.05, tall * 0.33],
        [0, tall * 0.34],
      ],
      mixed(green, 0x4a7a5c, by * 0.14),
      8,
    )
  }
}

export const LAKESIDE_MAKES: Readonly<Partial<Record<ThingKind, Make>>> = {
  pine,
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
