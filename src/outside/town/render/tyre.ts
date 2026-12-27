import { mixed } from "@/src/shared/render/shapes"
import { mess } from "./building"
import type { Mason, Vec } from "./mason"

/** One that lies there, with rain in it */
export const tyre = (m: Mason, [x, y, z]: Vec, r: number, seed = 0) => {
  const color = mixed(0x1d1d22, 0x34343a, mess(seed))
  m.lathe(
    [x, y, z],
    [
      [r * 0.86, 0],
      [r, 0.05],
      [r, 0.13],
      [r * 0.86, 0.18],
      [r * 0.62, 0.17],
      [r * 0.56, 0.08],
    ],
    ...([color, 16] as const),
  )
  m.with({ gloss: 0.85 }, () =>
    m.post([x, y, z], r * 0.58, 0.07, 0x10141c, { sides: 12 }),
  )
  // Its tread
  for (let i = 0; i < 16; i += 1) {
    const way = ((i + 0.5) / 16) * Math.PI * 2
    m.at({ x, y: y + 0.045, z, turn: (way / Math.PI) * 2 }, () =>
      m.box([0, 0, r], [0.03, 0.09, 0.012], 0x0e0e12, { soft: 0 }),
    )
  }
}
