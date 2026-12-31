import { placeAt, PLACES } from "@/src/outside/town/sim/map/places"
import { AMBER, COLD, mess, PAINT, type Tools } from "./building"

/* What is written on houses, hangs over streets and lies about: the town's jokes and stories. */

const P = PAINT

/** By lamps one finds home: those near the inn are amber, and burn. */
export const lampPost = (tools: Tools, x: number, z: number, seed: number) => {
  const { m, shine } = tools
  const danger = placeAt(PLACES, { x, y: z })?.danger ?? 2
  const isHome = danger <= 1
  const own = mess(seed)
  const color = isHome ? AMBER : COLD
  const channel =
    !isHome && own > (danger >= 3 ? 0.5 : 0.7) ? "dying" : "steady"
  // Some are out for good, further out.
  const isOut = danger >= 2 && own < 0.12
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
  m.with({ glow: isOut ? 0 : isHome ? 3.4 : 2.6, channel }, () =>
    m.ball([0, 2.8, 0], [0.16, 0.18, 0.16], color, 8, 6),
  )
  if (!isOut)
    shine([0, 2.8, 0], color, isHome ? 2.1 : 1.45, isHome ? 8.5 : 7, {
      channel,
    })
}
