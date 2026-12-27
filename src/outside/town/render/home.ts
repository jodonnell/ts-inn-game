import {
  FRONT_DOOR,
  WINGS,
  type InnWing,
  type WingId,
} from "@/src/outside/town/sim/map/lakeside"
import type { Side } from "@/src/outside/town/sim/map/kinds"
import { mess, PAINT, TURNS, WARM, type Tools } from "./building"
import type { Vec } from "./mason"
import { MOST_PARTS } from "./material"

/*
 * The inn as one sees it from outside by night: its walls where they are in there, in the
 * colours that they have in there, with a low roof, and curtains before all that is lit. The
 * front door looks away from the camera, so the roof is low before it, and a carpet, two
 * lanterns and a lot of light say where it is.
 */

const P = PAINT
/** Of the inn's walls, its woodwork, its curtains and its lamps. */
const C = {
  ...{ plaster: 0xd9c49a, wood: 0x5a2432, beam: 0x3f1c26, oak: 0x7a3a24 },
  ...{ roof: 0x8a5c46, ridge: 0x3c2c2c, curtain: 0x9c2432, gold: 0xd9a441 },
}
const PANEL = 0.86
/** How far a roof goes over its walls. */
const OVER = 0.3
/** Its roofs are lit by the moon only: see `isRoof` in material.ts. No house has this part. */
const ROOF = MOST_PARTS - 1

type Shape = Readonly<{
  /** Up to its roof, and how much higher that goes, along which way. */
  walls: number
  rises: number
  ridge: "east" | "south"
  /** Its northern end leans back by so much. */
  hip?: number
}>
const SHAPES: Readonly<Record<WingId, Shape>> = {
  rooms: { walls: 2.05, rises: 1.7, ridge: "east" },
  // Low at its front, for who stands before the door to be seen over it
  lobby: { walls: 2.1, rises: 1.7, ridge: "south", hip: 2.6 },
  frontRooms: { walls: 2.2, rises: 1.4, ridge: "east" },
  closet: { walls: 2, rises: 0.8, ridge: "east" },
  passage: { walls: 2, rises: 0.8, ridge: "south" },
  wayToBar: { walls: 1.95, rises: 0.6, ridge: "east" },
  kitchen: { walls: 2.3, rises: 1.3, ridge: "east" },
  bar: { walls: 2.5, rises: 1.7, ridge: "east" },
}

/** Where windows are, so far along a wall from its north or west end. */
const WINDOWS: readonly (readonly [
  wing: WingId,
  side: Side,
  wide: number,
  ...all: readonly number[],
])[] = [
  ["rooms", "north", 1.8, 4, 9.5, 13, 20.5, 26, 30, 38, 42.5, 47, 55],
  ["rooms", "east", 1.6, 3],
  ["lobby", "north", 1.2, 8.8, 13.4],
  ["lobby", "east", 1.7, 2.6, 5.6, 8.6],
  ["frontRooms", "south", 1.8, 3, 8, 12.4, 19.5, 24.5, 28.6],
  ["closet", "south", 1.2, 6],
  ["passage", "east", 1.2, 1.4],
  ["wayToBar", "north", 1.2, 3, 6, 9],
  ["kitchen", "south", 1.8, 3, 7.6],
  ["kitchen", "east", 1.4, 4.6],
  ["bar", "north", 1.8, 2, 6.5, 11],
  ["bar", "south", 2.4, 2.4, 6.5, 10.6],
  ["bar", "east", 2, 2.2, 5.8],
]

const wingOf = (id: WingId) => WINGS.find((wing) => wing.id === id)!

const wallsOf = ({ m }: Tools, wing: InnWing) => {
  const { x, y, width, depth, id } = wing
  const { walls } = SHAPES[id]
  const [cx, cz] = [x + width / 2, y + depth / 2]
  m.with({ layer: "planks", gloss: 0.3 }, () =>
    m.box([cx, 0, cz], [width, PANEL, depth], C.wood, { soft: 0 }),
  )
  m.with({ layer: "plaster" }, () =>
    m.box(
      [cx, PANEL, cz],
      [width - 0.08, walls - PANEL, depth - 0.08],
      C.plaster,
      { soft: 0 },
    ),
  )
  m.with({ layer: "planks" }, () => {
    m.box([cx, PANEL - 0.05, cz], [width + 0.08, 0.12, depth + 0.08], C.beam, {
      soft: 0.02,
    })
    // Posts at the corners, and along the walls that are seen
    const post = (px: number, pz: number) =>
      m.box([px, 0, pz], [0.18, walls, 0.18], C.beam, { soft: 0.02 })
    for (const px of [x, x + width])
      for (const pz of [y, y + depth]) post(px, pz)
    const across = Math.round(width / 5)
    for (let i = 1; i < across; i += 1)
      post(x + (i / across) * width, y + depth)
    const down = Math.round(depth / 5)
    for (let i = 1; i < down; i += 1) post(x + width, y + (i / down) * depth)
  })
}

const roofOf = ({ m }: Tools, wing: InnWing) => {
  const { x, y, width, depth, id } = wing
  const { walls, rises, ridge, hip = 0 } = SHAPES[id]
  const isAcross = ridge === "east"
  const seed = Math.round(x * 3 + y)
  const [long, wide] = isAcross ? [width, depth] : [depth, width]
  const [l, r] = [-long / 2 - OVER, long / 2 + OVER]
  const f = wide / 2 + OVER
  const low = walls - (rises * OVER) / (wide / 2)
  const high = walls + rises
  const end = r - hip
  // All as if its ridge went east: the other kind is turned, with its right end to the north.
  const middle = { x: x + width / 2, z: y + depth / 2 }
  m.at({ ...middle, turn: isAcross ? 0 : 1 }, () => {
    m.with({ layer: "roof", gloss: 0.35, house: ROOF }, () => {
      const at = (px: number, py: number, pz: number): Vec => [px, py, pz]
      m.patch(
        [at(l, low, f), at(r, low, f), at(end, high, 0), at(l, high, 0)],
        C.roof,
      )
      m.patch(
        [at(r, low, -f), at(l, low, -f), at(l, high, 0), at(end, high, 0)],
        C.roof,
      )
      if (hip) m.flap(at(r, low, f), at(r, low, -f), at(end, high, 0), C.roof)
      // It has been mended with what there was.
      m.with({ layer: "planks" }, () => {
        for (let i = 0; i < long / 9; i += 1) {
          const way = mess(seed + i + 40) > 0.4 ? 1 : -1
          const px = l + 1.5 + mess(seed + i + 9) * (end - l - 3)
          const z = f * (0.3 + mess(seed + i) * 0.45)
          const by = (pz: number) => low + ((f - pz) / f) * (high - low) + 0.03
          const lean = (mess(seed + i + 70) - 0.5) * 0.2
          for (const [one, color] of [0x7a6450, 0x8a7258].entries())
            m.patch(
              [
                at(px - way * 0.45, by(z + 0.3), way * (z + 0.3 - one * 0.28)),
                at(px + way * 0.45, by(z + 0.3), way * (z + 0.3 - one * 0.28)),
                at(
                  px + way * (0.45 + lean),
                  by(z + 0.06),
                  way * (z + 0.06 - one * 0.28),
                ),
                at(
                  px - way * (0.45 - lean),
                  by(z + 0.06),
                  way * (z + 0.06 - one * 0.28),
                ),
              ],
              color,
            )
        }
      })
    })
    m.with({ layer: "plaster" }, () => {
      const gable = (ex: number, way: 1 | -1) =>
        m.flap(
          [ex, walls, (way * wide) / 2],
          [ex, walls, (-way * wide) / 2],
          [ex, high - 0.04, 0],
          C.plaster,
        )
      gable(-long / 2 + 0.05, -1)
      if (!hip) gable(long / 2 - 0.05, 1)
    })
    m.with({ layer: "planks" }, () => {
      m.box([(l + end) / 2, high - 0.08, 0], [end - l, 0.16, 0.24], C.ridge, {
        soft: 0.04,
      })
      for (const way of [1, -1]) {
        m.box([0, low - 0.08, way * f], [r - l, 0.14, 0.12], C.beam)
        for (const [ex, top] of [
          [l, l],
          [r, end],
        ])
          m.rod(
            [
              [ex, low, way * f],
              [top, high + 0.02, 0],
            ],
            0.07,
            C.beam,
            4,
          )
      }
      if (hip) m.box([r, low - 0.08, 0], [0.12, 0.14, 2 * f], C.beam)
    })
  })
}

const facing = (
  { m }: Tools,
  { x, y, width, depth }: InnWing,
  side: Side,
  at: number,
  make: () => void,
) => {
  const place = {
    south: { x: x + at, z: y + depth },
    north: { x: x + at, z: y },
    east: { x: x + width, z: y + at },
    west: { x, z: y + at },
  }[side]
  m.at({ ...place, turn: TURNS[side] }, make)
}

/** A lit window with its curtains half drawn, as all are in there. */
const windowIn = ({ m }: Tools, wide: number) => {
  const [low, high] = [0.72, 1.86]
  const tall = high - low
  m.with({ glow: 1.5 }, () =>
    m.box([0, low, 0.02], [wide, tall, 0.04], 0xffbe6a, { soft: 0 }),
  )
  m.with({ glow: 0.55 }, () => {
    for (const side of [-1, 1])
      for (const [i, part] of [0.5, 0.36].entries())
        m.box(
          [side * wide * part, low + 0.02, 0.05 + i * 0.012],
          [wide * 0.13, tall - 0.04, 0.03],
          i ? 0xb52c38 : C.curtain,
          { soft: 0 },
        )
    m.box([0, high - 0.22, 0.075], [wide, 0.2, 0.03], C.curtain, { soft: 0 })
    m.box([0, high - 0.24, 0.085], [wide, 0.04, 0.03], C.gold, { soft: 0 })
  })
  m.with({ layer: "planks" }, () => {
    const bar = (cx: number, y: number, w: number, h: number, out = 0.13) =>
      m.box([cx, y, out / 2], [w, h, out], C.oak, { soft: 0.02 })
    for (const side of [-1, 1]) bar((side * (wide + 0.1)) / 2, low, 0.12, tall)
    bar(0, low, 0.05, tall, 0.1)
    bar(0, low + tall * 0.56, wide, 0.05, 0.1)
    bar(0, high, wide + 0.3, 0.12, 0.18)
    bar(0, low - 0.1, wide + 0.3, 0.1, 0.24)
  })
}

/** What says from afar that this is home: its letters on the lobby's roof. */
const letters = (tools: Tools) => {
  const { m } = tools
  const lobby = wingOf("lobby")
  const { walls, rises } = SHAPES.lobby
  const [cx, cz] = [lobby.x + lobby.width / 2, lobby.y + lobby.depth * 0.5]
  m.at({ x: cx, z: cz, y: walls + rises - 0.5 }, () => {
    for (const x of [-2.1, -0.75, 0.75, 2.1])
      m.rod(
        [
          [x, 0, -0.1],
          [x, 1.15, -0.1],
        ],
        0.05,
        P.iron,
        4,
      )
    m.box([0, 0.72, -0.1], [4.6, 0.08, 0.08], P.iron, { soft: 0.02 })
    m.box([0, 2.2, -0.1], [4.6, 0.08, 0.08], P.iron, { soft: 0.02 })
    const bar = (points: readonly Vec[]) => {
      m.rod(points, 0.15, C.wood, 6)
      m.with({ glow: 2.6 }, () =>
        m.rod(
          points.map(([x, y, z]): Vec => [x, y, z + 0.1]),
          0.085,
          0xffc476,
          6,
        ),
      )
    }
    const [low, high] = [0.8, 2.15]
    const n = (x: number) =>
      bar([
        [x - 0.45, low, 0],
        [x - 0.45, high, 0],
        [x + 0.45, low, 0],
        [x + 0.45, high, 0],
      ])
    bar([
      [-1.6, low, 0],
      [-1.6, high, 0],
    ])
    n(-0.25)
    n(1.45)
  })
}

/** The top of the front door, which is round as all are in there, over the edge of the roof. */
const doorTop = ({ m }: Tools) => {
  const [radius, up] = [0.95, 2]
  const around = (r: number, by: number, z: number): Vec => {
    const angle = (by / 14) * Math.PI
    return [Math.cos(angle) * r, up + Math.sin(angle) * r, z]
  }
  const arc = Array.from({ length: 15 }, (_, by) => by)
  m.with({ layer: "planks", gloss: 0.4 }, () => {
    for (const by of arc.slice(1))
      m.flap(
        [0, up, 0.06],
        around(radius, by - 1, 0.06),
        around(radius, by, 0.06),
        0x8a4526,
      )
    m.rod(
      arc.map((by) => around(radius, by, 0)),
      0.13,
      C.oak,
      7,
    )
  })
  m.with({ gloss: 1 }, () =>
    m.rod(
      Array.from({ length: 13 }, (_, i): Vec => {
        const angle = (i / 12) * 2 * Math.PI
        return [Math.cos(angle) * 0.25, 2.5 + Math.sin(angle) * 0.25, 0.1]
      }),
      0.05,
      P.brass,
      5,
    ),
  )
  m.with({ glow: 2.6 }, () =>
    m.ball([0, 2.5, 0.06], [0.23, 0.23, 0.06], 0xffcf80, 12, 6),
  )
}

/** What is paved about the inn is lit as it is, whoever looks: one sees from afar where home is. */
const paving = ({ m }: Tools) => {
  const { x, y, width } = FRONT_DOOR
  const rooms = wingOf("rooms")
  m.with({ layer: "slabs", gloss: 0.3 }, () => {
    m.lying([x + width / 2 + 0.6, 0.016, y - 2.4], [8, 4.8], 0xa79fa6)
    const long = rooms.width - 0.6
    m.lying([rooms.x + long / 2, 0.016, rooms.y - 0.75], [long, 1.5], 0xa79fa6)
  })
}

const frontDoor = (tools: Tools) => {
  const { m, shine } = tools
  const { x, y, width } = FRONT_DOOR
  m.at({ x: x + width / 2, z: y }, () => {
    doorTop(tools)
    // The carpet of the lobby goes on out to whoever comes.
    m.lying([0, 0.022, -2], [1.5, 3.7], C.gold)
    m.lying([0, 0.026, -2], [1.36, 3.56], 0x7c2430)
    m.with({ layer: "carpet" }, () =>
      m.lying([0, 0.03, -1.5], [1.2, 0.62], 0x8a6a4a),
    )
    for (const side of [-1, 1]) {
      m.at({ x: side * 1.7, z: -1.7 }, () => {
        m.with({ gloss: 0.7 }, () => {
          m.post([0, 0, 0], 0.13, 0.1, P.brass)
          m.post([0, 0.1, 0], 0.045, 1.15, P.brass)
          m.lathe(
            [0, 1.56, 0],
            [
              [0.2, 0],
              [0.06, 0.16],
              [0, 0.24],
            ],
            P.brass,
            8,
          )
        })
        m.with({ glow: 4 }, () =>
          m.lathe(
            [0, 1.24, 0],
            [
              [0.08, 0],
              [0.15, 0.12],
              [0.13, 0.32],
            ],
            0xffc070,
            8,
          ),
        )
        shine([0, 1.5, -0.1], WARM, 1.1, 4.5)
      })
      // A fern in a pot, as in the hallway
      m.at({ x: side * 2.5, z: -1.6 }, () => {
        m.lathe(
          [0, 0, 0],
          [
            [0.2, 0],
            [0.28, 0.4],
            [0, 0.4],
          ],
          0xa85a3c,
          9,
        )
        for (let i = 0; i < 6; i += 1)
          m.ball(
            [Math.sin(i * 1.05) * 0.2, 0.56, Math.cos(i * 1.05) * 0.2],
            [0.2, 0.2, 0.2],
            i % 2 ? P.leaf : P.bush,
            6,
            4,
          )
      })
    }
    shine([0, 2.2, -1.2], WARM, 3, 9, { isUnseen: true })
    shine([0, 2.2, -0.3], 0xffd08a, 1.4, 3)
  })
}

/** Small lamps on a wire along the edges of its roofs that look at the road and the lot. */
const lampsOnEdge = ({ m }: Tools) => {
  const row = (from: Vec, to: Vec) => {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2])
    const many = Math.round(long / 1.1)
    m.rod([from, to], 0.015, P.dark, 3)
    for (let i = 0; i <= many; i += 1) {
      const t = i / many
      // Some have gone out, and nobody has seen to it yet.
      const isOut = mess(i * 3 + long) < 0.12
      m.with({ glow: isOut ? 0 : 3.2 }, () =>
        m.ball(
          [
            from[0] + (to[0] - from[0]) * t,
            from[1] - 0.07,
            from[2] + (to[2] - from[2]) * t,
          ],
          [0.075, 0.09, 0.075],
          isOut ? 0x8a8078 : 0xffb65c,
          6,
          4,
        ),
      )
    }
  }
  for (const id of ["rooms", "lobby", "bar"] as const) {
    const { x, y, width, depth } = wingOf(id)
    const { walls, rises, ridge } = SHAPES[id]
    const half = (ridge === "east" ? depth : width) / 2
    const up = walls - (rises * OVER) / half + 0.12
    const [l, right, n] = [x - OVER, x + width + OVER, y - OVER - 0.05]
    row([l, up, n], [right, up, n])
    if (id === "lobby") row([right, up, n], [right, up, y + depth])
  }
}

export const buildInn = (tools: Tools) => {
  const { m, shine } = tools
  for (const wing of WINGS) {
    wallsOf(tools, wing)
    roofOf(tools, wing)
  }
  for (const [id, side, wide, ...all] of WINDOWS)
    for (const at of all)
      facing(tools, wingOf(id), side, at, () => {
        windowIn(tools, wide)
        shine([0, 1.3, 0.35], WARM, 1.7, 6.5)
      })
  paving(tools)
  letters(tools)
  lampsOnEdge(tools)
  frontDoor(tools)
  // The stove in the lobby, and the ovens of the kitchen
  for (const [id, dx, dz, tall] of [
    ["lobby", 9.5, 1.9, 3.7],
    ["kitchen", 8.6, 2.2, 3.6],
    ["rooms", 18, 5, 4.2],
  ] as const) {
    const { x, y } = wingOf(id)
    m.with({ layer: "brick" }, () => {
      m.box([x + dx, 2, y + dz], [0.7, tall - 2, 0.6], 0x9a5a48, { soft: 0.02 })
      m.box([x + dx, tall, y + dz], [0.85, 0.12, 0.75], C.beam)
    })
  }
}
