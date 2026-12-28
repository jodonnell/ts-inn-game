import type { House } from "@/src/outside/town/sim/map/kinds"
import { mess, PAINT, pick, TURNS, type Tools } from "./building"
import type { Vec } from "./mason"
import { CUT } from "./material"

/* The pans in the workshop where they were mended, on its shelves and hung up on its walls. */

const COPPER = 0xb8683a
const SIDES = 12
const METALS = [COPPER, 0x5a5f6a, PAINT.steel, 0xc98a4a, 0x7d8490] as const

/** A pan that stands there, as large as asked. Its handle looks away from the wall. */
export const pan = (
  { m }: Tools,
  at: readonly [x: number, y: number, z: number],
  seed: number,
  size = 1,
) => {
  const wide = (0.1 + mess(seed) * 0.05) * size
  const high = (mess(seed + 1) > 0.5 ? 0.06 : 0.13) * size
  const color = pick(METALS, seed)
  const [x, y, z] = at
  m.with({ gloss: 0.6 }, () => {
    m.lathe(
      at,
      [
        [wide * 0.85, 0],
        [wide, high],
        [wide * 0.86, high],
        [wide * 0.76, 0.02],
        [0, 0.02],
      ],
      ...([color, 10] as const),
    )
    m.rod(
      [
        [x, y + high * 0.8, z + wide],
        [x, y + high + 0.02, z + wide + 0.15 * size],
      ],
      ...([0.016 * size, PAINT.iron, 4] as const),
    )
  })
}

/** Hung on a wall that looks south, by its handle, with its bottom to whoever looks. */
const hung = ({ m }: Tools, along: number, up: number, seed: number) => {
  const wide = 0.17 + mess(seed) * 0.07
  const color = pick(METALS, seed + 3)
  m.with({ gloss: 0.6 }, () => {
    m.rod(
      [
        [along, up, 0.05],
        [along, up - 0.24, 0.05],
      ],
      ...([0.022, PAINT.iron, 4] as const),
    )
    const around = Array.from({ length: SIDES + 1 }, (_, i): Vec => {
      const turn = (i / SIDES) * 2 * Math.PI
      const [dx, dy] = [Math.cos(turn) * wide, Math.sin(turn) * wide]
      return [along + dx, up - 0.24 - wide + dy, 0.09]
    })
    const middle: Vec = [along, up - 0.24 - wide, 0.1]
    around.slice(1).forEach((to, i) => m.flap(middle, around[i], to, color))
    m.rod(around, 0.022, PAINT.iron, 4)
    // It has been mended.
    m.box([along + 0.03, up - 0.26 - wide, 0.1], [0.08, 0.07, 0.02], 0xd8c08a, {
      soft: 0,
    })
  })
}

/** What hangs outside of it, and its name. */
export const dressWorkshop = (
  tools: Tools,
  { x, y: z, width, depth }: House,
  part: number,
) => {
  const { m, sign, shine } = tools
  const rows = [
    { side: "south", at: [0.36, 2.3, 4.75, 6.68] },
    { side: "east", at: [0.6, 1.15, 3.7, 4.3] },
  ] as const
  for (const { side, at } of rows) {
    const place =
      side === "south" ? { x, z: z + depth } : { x: x + width, z: z + depth }
    m.at({ ...place, turn: TURNS[side] }, () =>
      m.with({ house: 1.9 > CUT ? part : 0 }, () =>
        at.forEach((along, i) => hung(tools, along, 1.9, i * 5 + along * 7)),
      ),
    )
  }
  // Hung from the edge of the roof, over the door
  m.at({ x: x + 3.5, y: 2.12, z: z + depth }, () =>
    sign(
      {
        text: { en: "PANS MENDED", es: "SE ARREGLAN SARTENES" },
        ...{ ink: "#f3dfb0", board: "#33545a", rim: "#b8683a", glow: 0.25 },
      },
      ...([[0, 0, 0.66], [2.3, 0.42], { house: part }] as const),
    ),
  )
  // Somebody has left the light on over the door.
  shine([x + 3.5, 2.2, z + depth + 0.6], 0xffb060, 1.1, 3.6)
}
