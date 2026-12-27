import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { PAINT, type Tools } from "./building"
import type { Channel, Vec } from "./mason"
import type { Sign } from "./signs"
import { DINER_NAME, NEON } from "./roadsideThings"

/*
 * The neon of the diner, by which one knows it from afar: two lines round its roof, and its name
 * over the door. Light falls close to its walls and before its door, and leaves the lot between dark.
 */

const CHROME = 0xc4ccd8
const EAT: Sign = {
  text: { en: "Eat", es: "Comer" },
  ...{ ink: "#6fc8ff", glow: 2.1, channel: "dying", isBent: true },
}
/** How far out from the wall the tubes are, and how high. */
const OUT = 0.22
export const LINES = [
  { up: 2.98, color: NEON.pink, channel: "neon" },
  { up: 2.72, color: NEON.blue, channel: "steady" },
] as const

/** A line of neon along the south and the east of a roof, and what of it is seen in gloss and in water. */
const lineRound = (
  { m, shine }: Tools,
  { x, y: z, width, depth }: Piece,
  part: number,
  {
    up,
    color,
    channel,
  }: Readonly<{ up: number; color: number; channel: Channel }>,
) => {
  const [r, f] = [x + width + OUT, z + depth + OUT]
  m.with({ glow: 2.3, channel, house: part }, () => {
    m.rod(
      [
        [x - OUT, up, f],
        [r, up, f],
      ],
      0.034,
      color,
      6,
    )
    m.rod(
      [
        [r, up, f],
        [r, up, z - OUT],
      ],
      0.034,
      color,
      6,
    )
  })
  // What holds it, every so often
  m.with({ gloss: 1, house: part }, () => {
    for (let at = 0.6; at < width; at += 1.2)
      m.box([x + at, up - 0.05, f - 0.07], [0.05, 0.1, 0.2], CHROME, {
        soft: 0,
      })
    for (let at = 0.6; at < depth; at += 1.2)
      m.box([r - 0.07, up - 0.05, z + at], [0.2, 0.1, 0.05], CHROME, {
        soft: 0,
      })
  })
  // These light nothing: they are there to be seen. The lower line is seen beside the upper one.
  const beside = channel === "steady" ? 0.5 : 0
  for (let at = 0; at <= width; at += 0.4)
    shine([x + at, up, f + beside], color, 1.1, 0, { channel })
  for (let at = 0; at <= depth; at += 0.4)
    shine([r + beside, up, z + at], color, 1.1, 0, { channel })
}

/** All of it is of the house's `part`, and goes away with its roof. */
export const lightDiner = (tools: Tools, diner: Piece, part: number) => {
  const { m, shine, sign } = tools
  const { x, y: z, width, depth } = diner
  const [front, right, middle] = [z + depth, x + width, x + width / 2]
  for (const line of LINES) lineRound(tools, diner, part, line)
  // Pink and blue in turns, no further than one can reach out from the wall
  for (let i = 0; i * 1.8 < width - 1; i += 1)
    shine(
      [x + 0.9 + i * 1.8, 1.8, front + 0.45],
      LINES[i % 2].color,
      0.62,
      2.3,
      {
        ...{ channel: LINES[i % 2].channel, isUnseen: true },
      },
    )
  for (let i = 0; i * 1.8 < depth - 1; i += 1)
    shine(
      [right + 0.45, 1.8, z + 0.9 + i * 1.8],
      LINES[i % 2].color,
      0.55,
      2.3,
      {
        ...{ channel: LINES[i % 2].channel, isUnseen: true },
      },
    )

  // Its name stands on the edge of the roof, on a frame that one sees from behind only
  sign(DINER_NAME, [middle, 4.02, front + 0.12], [6.9, 1.5], { house: part })
  m.with({ house: part }, () => {
    for (const high of [3.42, 4.3])
      m.rod(
        [
          [middle - 3.3, high, front - 0.06],
          [middle + 3.3, high, front - 0.06],
        ],
        ...([0.03, PAINT.iron, 4] as const),
      )
    for (const at of [-3, -1, 1, 3]) {
      const foot: Vec = [middle + at, 3, front - 0.9]
      m.rod([foot, [middle + at, 4.3, front - 0.06]], 0.025, PAINT.iron, 4)
      m.post([middle + at, 3, front - 0.06], 0.03, 1.35, PAINT.iron, {
        sides: 5,
      })
    }
  })
  for (let at = -3; at <= 3; at += 0.5)
    shine([middle + at, 3.9, front + 0.3], NEON.pink, 1.5, 0, {
      channel: "neon",
    })
  m.at({ x: right + 0.12, y: 3.85, z: z + 8.6, turn: 1 }, () => {
    sign(EAT, [0, 0, 0], [3.2, 1.05], { house: part })
    m.with({ house: part }, () => {
      for (const at of [-0.62, 0.62])
        m.post([at, -0.8, -0.18], 0.03, 1.3, PAINT.iron, { sides: 5 })
    })
  })
  // The one pool that says where the door is
  shine([middle, 2.4, front + 1.3], NEON.pink, 2.1, 4.6, {
    ...{ channel: "neon", isUnseen: true },
  })
}
