import type { House } from "@/src/outside/town/sim/map/kinds"
import type { Tools } from "./building"

/* What there is at the loggers' house besides its walls: its name, and light at its door. */

export const dressBunkhouse = (
  { m, sign, shine }: Tools,
  { x, y: z, depth }: House,
  part: number,
) => {
  // Hung from the edge of the roof, over the door
  m.at({ x: x + 3.2, y: 2.12, z: z + depth }, () =>
    sign(
      {
        text: { en: "BOOTS OFF", es: "SIN BOTAS" },
        ...{ ink: "#f0dcae", board: "#5a3a28", rim: "#8a5a34", glow: 0.25 },
      },
      ...([[0, 0, 0.5], [2, 0.42], { house: part }] as const),
    ),
  )
  shine([x + 3.2, 2.2, z + depth + 0.6], 0xffa850, 1.1, 3.6)
}
