import {
  BAYS,
  EXTENT,
  HIGHWAY,
  JETTY_AT,
  LAKESIDE_THINGS,
  shoreAt,
} from "@/src/outside/town/sim/map/lakeside"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, WARM, type Tools } from "./building"
import { WIRES } from "./lakesideThings"
import type { Vec } from "./mason"

/* What is painted and lies about by the lake, and hangs over the highway. */

const P = PAINT

/** The lines of the highway and of the lot. */
const lines = ({ m }: Tools) => {
  const flat = (
    x: number,
    z: number,
    width: number,
    depth: number,
    color: number,
  ) => m.lying([x + width / 2, 0.012, z + depth / 2], [width, depth], color)
  const { y, depth, width } = HIGHWAY
  m.with({ layer: "asphalt" }, () => {
    const [from, long] = [HIGHWAY.x - 18, width + 36]
    for (const by of [-0.17, 0.07])
      flat(from, y + depth / 2 + by, long, 0.11, 0xd8a83c)
    for (const at of [y + 0.25, y + depth - 0.37])
      flat(from, at, long, 0.12, 0xb9b7a8)
    for (let i = 0; i <= BAYS.many; i += 1)
      flat(
        BAYS.x + i * BAYS.width,
        BAYS.y,
        ...([0.11, BAYS.depth - 0.1, 0xb9b7a8] as const),
      )
  })
}

/** From pole to pole, and on out of the world. */
const wires = ({ m }: Tools) => {
  const poles = LAKESIDE_THINGS.filter(({ kind }) => kind === "pole").map(
    ({ x, y, width, depth }) => [x + width / 2, y + depth / 2] as const,
  )
  const apart = poles[1][0] - poles[0][0]
  const all = [
    [poles[0][0] - apart, poles[0][1]] as const,
    ...poles,
    [poles.at(-1)![0] + apart, poles.at(-1)![1]] as const,
  ]
  for (const by of WIRES.apart)
    all.slice(1).forEach(([x, z], i) => {
      const [fromX, fromZ] = all[i]
      m.rod(
        Array.from({ length: 9 }, (_, at): Vec => {
          const t = at / 8
          return [
            fromX + (x - fromX) * t,
            WIRES.high + 0.06 - Math.sin(t * Math.PI) * 0.7,
            fromZ + (z - fromZ) * t + by,
          ]
        }),
        0.014,
        P.dark,
        3,
      )
    })
}

/** Stones and reeds where the land ends. */
const shore = ({ m }: Tools) => {
  for (let i = 0; i < EXTENT.width * 1.6; i += 1) {
    const x = i / 1.6
    const z = shoreAt(x) + 0.25 + (mess(i) - 0.5) * 0.5
    if (x > JETTY_AT.x - 0.5 && x < JETTY_AT.x + JETTY_AT.width + 0.5) continue
    if (mess(i + 300) > 0.45) {
      const r = 0.14 + mess(i + 50) * 0.28
      m.with({ gloss: 0.4 }, () =>
        m.ball(
          [x, 0.02, z],
          [r * 1.2, r * 0.7, r],
          mixed(0x6f6c7c, 0x4a4a5c, mess(i + 8)),
          7,
          5,
        ),
      )
    } else
      for (let by = 0; by < 5; by += 1) {
        const [dx, dz] = [mess(i + by * 9) - 0.5, mess(i + by * 5) - 0.1]
        const tall = 0.6 + mess(i + by) * 0.7
        m.rod(
          [
            [x + dx * 0.6, 0, z + dz * 0.6],
            [x + dx * 0.75, tall, z + dz * 0.6],
          ],
          0.02,
          0x5a7a48,
          3,
        )
        if (by % 2 === 0)
          m.post([x + dx * 0.75, tall, z + dz * 0.6], 0.045, 0.2, 0x6a4028, {
            sides: 5,
          })
      }
  }
}

/** Ferns between the trunks, where the light of the moon gets */
const undergrowth = ({ m }: Tools) => {
  const firs = LAKESIDE_THINGS.filter(
    ({ kind, y }) => kind === "pine" && y > HIGHWAY.y,
  )
  firs.forEach(({ x, y }, tree) => {
    for (let i = 0; i < 3; i += 1) {
      const seed = tree * 5 + i
      const way = mess(seed) * 2 * Math.PI
      const far = 1.1 + mess(seed + 60) * 0.7
      const at = [
        x + 0.35 + Math.sin(way) * far,
        y + 0.35 + Math.cos(way) * far,
      ]
      if (
        at[1] < HIGHWAY.y + HIGHWAY.depth + 0.8 ||
        at[1] > shoreAt(at[0]) - 0.6
      )
        continue
      const size = 0.7 + mess(seed + 90) * 0.6
      m.at({ x: at[0], z: at[1], size, turn: mess(seed + 30) * 4 }, () => {
        for (let leaf = 0; leaf < 7; leaf += 1) {
          const [s, c] = [
            Math.sin((leaf / 7) * 2 * Math.PI),
            Math.cos((leaf / 7) * 2 * Math.PI),
          ]
          m.patch(
            [
              [s * 0.05 - c * 0.02, 0.05, c * 0.05 + s * 0.02],
              [s * 0.42 + c * 0.13, 0.36, c * 0.42 - s * 0.13],
              [s * 0.72, 0.2, c * 0.72],
              [s * 0.42 - c * 0.13, 0.36, c * 0.42 + s * 0.13],
            ],
            mixed(0x4c7a3e, 0x2f5a44, mess(seed + leaf)),
          )
        }
      })
    }
  })
}

/** The boat is still there, but its rope isn't tied to anything any more. */
const jetty = ({ m, shine }: Tools) => {
  const { x, y, width, depth } = JETTY_AT
  for (let i = 0; i < 4; i += 1)
    for (const side of [0, width])
      m.post(
        [x + side, 0, y + 0.8 + (i / 3) * (depth - 1)],
        0.09,
        0.5,
        0x6a5040,
      )
  m.with({ glow: 3 }, () =>
    m.ball([x + width, 0.62, y + depth - 0.2], [0.11, 0.13, 0.11], 0xffc070),
  )
  shine([x + width, 0.9, y + depth - 0.2], WARM, 1.5, 6)
  // Two pairs of shoes at its end, side by side: the proposal in the park
  for (const [dx, color] of [
    [0.4, P.dark],
    [0.6, P.dark],
    [0.95, P.red],
    [1.12, P.red],
  ] as const)
    m.box([x + dx, 0.01, y + depth - 0.4], [0.13, 0.11, 0.3], color, {
      soft: 0.05,
    })
  m.at({ x: x - 1.6, z: y + depth - 1.6, turn: 0.86 }, () =>
    m.with({ layer: "planks" }, () => {
      m.ball([0, 0.08, 0], [1.75, 0.36, 0.68], 0x9a4a3a, 12, 6)
      m.lying([0, 0.37, 0], [2.3, 0.78], 0x5a3e2c)
      for (const at of [-0.6, 0.5])
        m.box([at, 0.36, 0], [0.24, 0.06, 1], 0xc4955a)
      m.rod(
        [
          [-1, 0.44, -0.3],
          [0.9, 0.46, 0.35],
        ],
        0.035,
        0xd8b078,
        5,
      )
    }),
  )
}

/** All of it from the lakeside's own corner, as home.ts too. */
export const dressLakeside = (tools: Tools) => {
  lines(tools)
  wires(tools)
  shore(tools)
  undergrowth(tools)
  jetty(tools)
}
