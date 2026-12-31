import { AMBER, COLD, mess, PAINT, type Tools } from "./building"

/* The old lamps that stand by themselves. */

const P = PAINT

/** From here on, in tiles from the west, they are amber and burn. Those before are cold, or out. */
const WARM_FROM = 26

export const lampPost = (tools: Tools, x: number, seed: number) => {
  const { m, shine } = tools
  const isWarm = x >= WARM_FROM
  const own = mess(seed)
  const color = isWarm ? AMBER : COLD
  const channel = !isWarm && own > 0.7 ? "dying" : "steady"
  const isOut = !isWarm && own < 0.12
  m.with({ gloss: 0.6 }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [0.2, 0],
        [0.2, 0.12],
        [0.1, 0.24],
        [0.055, 0.5],
        [0.05, 2.5],
        [0.09, 2.56],
        [0.05, 2.62],
      ],
      P.iron,
      8,
    )
    m.lathe(
      [0, 2.62, 0],
      [
        [0.1, 0],
        [0.19, 0.36],
      ],
      P.iron,
      4,
    )
    m.lathe(
      [0, 2.98, 0],
      [
        [0.26, 0],
        [0.08, 0.17],
        [0.05, 0.26],
        [0, 0.3],
      ],
      P.iron,
      4,
    )
  })
  m.with({ glow: isOut ? 0 : isWarm ? 3.4 : 2.6, channel }, () =>
    m.ball([0, 2.8, 0], [0.16, 0.18, 0.16], color, 8, 6),
  )
  if (!isOut)
    shine([0, 2.8, 0], color, isWarm ? 2.1 : 1.45, isWarm ? 8.5 : 7, {
      channel,
    })
}
