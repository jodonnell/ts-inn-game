import {
  FRONT_DOOR,
  LAKESIDE_THINGS,
  WINGS,
  type InnWing,
  type PartId,
  type WingId,
} from "@/src/outside/town/sim/map/lakeside"
import type { Side } from "@/src/outside/town/sim/map/kinds"
import { mess, PAINT, TURNS, WARM, type Tools } from "./building"
import {
  blocksOf,
  buildBlocks,
  EDGE,
  edgeOf,
  ENTRY,
  HOME,
  LEDGE,
  UPSTAIRS,
} from "./homeBlocks"
import type { Vec } from "./mason"

/*
 * The inn as one sees it from outside by night: its walls where they are in there, in the
 * colours that they have in there, with low roofs, and curtains before all that is lit. The
 * front door looks away from the camera, so there is no roof behind it: one sees it stand open,
 * with the light and the carpet of the lobby coming out.
 */

const P = PAINT
const C = HOME

/** Where windows are, so far along a wall from its north or west end. */
const WINDOWS: readonly (readonly [
  wing: WingId,
  side: Side,
  wide: number,
  ...all: readonly number[],
])[] = [
  ["rooms", "north", 1.8, 4, 9.5, 13, 20.5, 26, 30, 38, 42.5, 47, 55],
  ["rooms", "east", 1.6, 3],
  ["lobby", "north", 1.2, 8.8],
  ["lobby", "east", 1.7, 2.6, 5.6, 8.6],
  ["frontRooms", "south", 1.8, 3, 8, 12.4, 19.5, 24.5, 28.6],
  // Clear of the lean-to
  ["closet", "south", 1.2, 9.5],
  ["passage", "east", 1.2, 1.4],
  ["wayToBar", "north", 1.2, 3, 6, 9],
  ["kitchen", "south", 1.8, 3, 7.6],
  ["kitchen", "east", 1.4, 4.6],
  ["bar", "north", 1.8, 2, 6.5, 11],
  ["bar", "south", 2.4, 2.4, 6.5, 10.6],
  ["bar", "east", 2, 2.2, 5.8],
  ["eastRooms", "north", 1.8, 4, 9.5, 13, 20.5, 26, 30, 38, 43, 47],
  ["eastRooms", "west", 1.4, 4.5],
  ["eastHallway", "north", 1.2, 3],
  ["eastHallway", "south", 1.4, 46, 52],
  // The bar stands before the first two of these.
  ["eastFrontRooms", "south", 1.8, 11.2, 14.6, 20.4, 25.6, 28.8],
  ["eastFrontRooms", "east", 1.6, 4.5],
  ["secondRooms", "north", 1.8, 4, 9.5, 13, 20.5, 26, 30, 38, 43, 47],
  ["secondRooms", "west", 1.4, 4.5],
  ["secondHallway", "north", 1.2, 3],
  ["secondHallway", "south", 1.4, 46, 52],
  ["secondFrontRooms", "south", 1.8, 3, 8, 12.4, 20.4, 25.6, 28.8],
  ["secondFrontRooms", "east", 1.6, 4.5],
  ["secondStairs", "south", 1.6, 2.6, 7.4],
]

const wingOf = (id: WingId) => WINGS.find((wing) => wing.id === id)!

const facing = (
  { m }: Tools,
  { x, y, width, depth, isUpstairs }: InnWing,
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
  m.at({ ...place, y: isUpstairs ? UPSTAIRS : 0, turn: TURNS[side] }, make)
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
  const [cx, cz] = [lobby.x + 6.6, lobby.y + lobby.depth * 0.56]
  m.at({ x: cx, z: cz, y: 2.7 }, () => {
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

/** Its front door stands open, inwards: it is what is seen of it from outside. */
export const DOOR_LEAF = {
  ...{ x: FRONT_DOOR.x + 0.06, z: FRONT_DOOR.y + 0.55, long: 1.8 },
}
const RADIUS = 0.98
/** Up to where its frame is straight. */
const STRAIGHT = 1.05

/** Half a round, from the right to the left. */
const roundOf = (radius: number, up: number, z: number, many = 14) =>
  Array.from({ length: many + 1 }, (_, i): Vec => {
    const angle = (i / many) * Math.PI
    return [Math.cos(angle) * radius, up + Math.sin(angle) * radius, z]
  })

/** The entry behind the front door, without a roof: floor, carpet, the door and its lamps. */
const entry = ({ m }: Tools) => {
  const { x, y, width, depth } = ENTRY
  const middle = FRONT_DOOR.x + FRONT_DOOR.width / 2
  // No lamp of the town shines in here, so all of it has the light of the lobby on it.
  m.with({ layer: "planks", glow: 0.75 }, () =>
    m.lying([x + width / 2, 0.02, y + depth / 2], [width, depth], 0x9a5c36),
  )
  m.with({ glow: 0.8 }, () => {
    m.lying([middle, 0.026, y + depth / 2], [1.5, depth], C.gold)
    m.lying([middle, 0.03, y + depth / 2], [1.36, depth], 0x8c2832)
  })
  // The wall to its west, which looks at the camera
  m.at({ x: x + 0.02, z: y + depth / 2, turn: 1 }, () => {
    m.with({ layer: "plaster", glow: 0.7 }, () =>
      m.box([0, 0.86, 0], [depth - 0.1, 1.04, 0.05], 0xf0cf94, { soft: 0 }),
    )
    m.with({ layer: "planks", glow: 0.45 }, () =>
      m.box([0, 0, 0], [depth - 0.1, 0.86, 0.06], 0x7c3040, { soft: 0 }),
    )
  })
  const leaf = { x: DOOR_LEAF.x, z: DOOR_LEAF.z + DOOR_LEAF.long / 2, turn: 1 }
  m.at(leaf, () => {
    const [half, up] = [DOOR_LEAF.long / 2, STRAIGHT]
    m.with({ layer: "planks", gloss: 0.4, glow: 0.7 }, () => {
      m.box([0, 0.04, 0], [half * 2, up - 0.04, 0.07], 0xa85a30, { soft: 0 })
      const arc = roundOf(half, up, 0.035)
      arc
        .slice(1)
        .forEach((to, i) => m.flap([0, up, 0.035], arc[i], to, 0xa85a30))
      for (const at of [-0.45, 0, 0.45])
        m.box([at, 0.06, 0.04], [0.03, up + 0.5, 0.02], C.oak, { soft: 0 })
      m.rod(roundOf(half - 0.02, up, 0.04), 0.05, C.oak, 5)
    })
    m.with({ glow: 2.4 }, () =>
      m.ball([0, 1.3, 0.05], [0.24, 0.24, 0.04], 0xffd890, 12, 6),
    )
    m.with({ gloss: 1, glow: 0.8 }, () => {
      m.rod(
        Array.from({ length: 13 }, (_, i): Vec => {
          const angle = (i / 12) * 2 * Math.PI
          return [Math.cos(angle) * 0.27, 1.3 + Math.sin(angle) * 0.27, 0.07]
        }),
        0.045,
        P.brass,
        5,
      )
      m.ball([-half + 0.2, 0.85, 0.1], [0.07, 0.07, 0.07], P.brass)
      for (const at of [0.35, 1.2])
        m.box([half - 0.25, at, 0.05], [0.5, 0.07, 0.03], P.brass)
    })
  })
  // Its frame, round as all are in there, with lamps on it
  m.at({ x: middle, z: FRONT_DOOR.y + 0.1 }, () => {
    m.with({ layer: "planks", gloss: 0.4, glow: 0.35 }, () => {
      for (const side of [-1, 1])
        m.post([side * (RADIUS + 0.06), 0, 0], 0.16, STRAIGHT + 0.1, C.oak)
      m.rod(roundOf(RADIUS, STRAIGHT, 0), 0.1, C.oak, 7)
    })
    m.with({ glow: 3.4 }, () => {
      for (const [bx, by] of roundOf(RADIUS + 0.13, STRAIGHT, 0, 10))
        m.ball([bx, by, 0.03], [0.055, 0.055, 0.055], 0xffc070, 6, 4)
    })
  })
  // To its east, ferns on a ledge
  const { walls } = LEDGE
  m.box(
    [LEDGE.x + LEDGE.width / 2, walls, LEDGE.y + LEDGE.depth / 2],
    [LEDGE.width + 0.12, 0.1, LEDGE.depth + 0.12],
    C.oak,
  )
  for (const by of [0.6, 1.5, 2.4])
    m.at(
      { x: LEDGE.x + 0.85, y: walls + 0.1, z: LEDGE.y + by, size: 0.75 },
      () => fern({ m }),
    )
}

/** In a pot, as in the hallway */
const fern = ({ m }: Pick<Tools, "m">) => {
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
      m.at({ x: side * 2.5, z: -1.6 }, () => fern(tools))
    }
    shine([0, 2.2, -1.2], WARM, 3, 9, { isUnseen: true })
    shine([0, 2.2, -0.3], 0xffd08a, 1.4, 3)
  })
}

const WING: ReadonlySet<PartId> = new Set(["eastWing", "secondFloor"])
/** Small lamps on a wire along the edges of its roofs that look at the road and the lot. */
const lampsOnEdge = ({ m }: Tools, part?: PartId) => {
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
  const blocks = blocksOf(part)
  for (const block of blocks) {
    // Those that look at the lot, and down to the bar
    if (block.y > FRONT_DOOR.y + 0.5 && block.x < FRONT_DOOR.x) continue
    if (block.rises === 0) continue
    // The wing's rooms in front only look at its hallway.
    if (block.part && WING.has(block.part) && block.y > FRONT_DOOR.y) continue
    const [l, right] = [block.x - EDGE, block.x + block.width + EDGE]
    const [up, n] = [edgeOf(block) + 0.08, block.y - EDGE - 0.12]
    row([l, up, n], [right, up, n])
  }
  const lobby = blocks.find(({ hip, x }) => hip && x + 15 > FRONT_DOOR.x + 2)
  if (!lobby) return
  const [up, east] = [edgeOf(lobby) + 0.08, lobby.x + lobby.width + EDGE + 0.12]
  row([east, up, lobby.y - EDGE], [east, up, lobby.y + lobby.depth])
}

/** The walls, roofs and windows of a part, or of what is there from the first. */
const walls = (tools: Tools, part?: PartId) => {
  const { shine } = tools
  buildBlocks(tools, part)
  for (const [id, side, wide, ...all] of WINDOWS)
    for (const at of wingOf(id).part === part ? all : [])
      facing(tools, wingOf(id), side, at, () => {
        // Those to the north are never seen, but throw their light on the lot.
        if (side !== "north") windowIn(tools, wide)
        shine([0, 1.3, 0.35], WARM, 1.7, 6.5)
      })
  lampsOnEdge(tools, part)
}

/** What has been bought, with its floors: see homeParts.ts. */
export const buildPart = (tools: Tools, part: PartId) => {
  walls(tools, part)
  for (const { x, y, width, depth, part: own, isUpstairs } of WINGS)
    if (own === part && !isUpstairs)
      tools.m.with({ layer: "planks" }, () =>
        tools.m.lying(
          [x + width / 2, 0.02, y + depth / 2],
          [width, depth],
          0x9a5c36,
        ),
      )
}

/** All that there is of the inn from the first. */
export const buildInn = (tools: Tools) => {
  const { m } = tools
  walls(tools)
  paving(tools)
  letters(tools)
  // The lamps of the lot burn for who comes home, wherever that one looks.
  for (const { kind, x, y, width, depth } of LAKESIDE_THINGS)
    if (kind === "lotLamp")
      m.with({ glow: 4 }, () =>
        m.box(
          [x + width / 2, 3.62, y + depth / 2],
          [0.42, 0.12, 0.84],
          0xffa848,
          { soft: 0.02 },
        ),
      )
  entry(tools)
  frontDoor(tools)
}
