import { Group, type BufferGeometry } from "three"
import type { WholeState } from "@/src/game/sim/state"
import type { KeepsakeId } from "@/src/game/sim/stories/state"
import type { MoreView, Stage } from "@/src/render/stage"
import {
  ball,
  block,
  BRASS,
  glazed,
  join,
  polished,
  post,
  rod,
  spindle,
  varnished,
  WALNUT,
} from "@/src/shared/render/shapes"
import { roomAt } from "@/src/sim/world"

/*
 * What stays of the stories of those who live at the inn, and of guests who come back, on a shelf in the lobby and on the wall over
 * it, behind the desk. There is no shelf until there is something to put on it. Each is drawn as if it
 * faced the south, from the middle of its foot, and then turned to the room.
 */

const [CREAM, RED, SLATE, COPPER] = [0xf4e6c0, 0xb03a26, 0x35505c, 0xc8703a]
const [PAPER, INK, DOUGH, GLASS] = [0xfbf6e6, 0x2a2430, 0xf1dcae, 0xb9d0cc]

const line = (x: number, up: number, long: number, wide: number, ink: number) =>
  block({ x, z: 0.045, width: long, depth: 0.012 }, up, wide, ink, 0)

/** A thin frame, and what is in it. */
const framed = (
  width: number,
  height: number,
  frame: number,
  inside: number,
) => [
  varnished(
    block(
      { x: -width / 2, z: 0, width, depth: 0.035 },
      0,
      height,
      frame,
      0.012,
    ),
  ),
  block(
    { x: 0.035 - width / 2, z: 0.03, width: width - 0.07, depth: 0.012 },
    ...([0.035, height - 0.07, inside, 0] as const),
  ),
]

/** PANS MENDED, and under it on which day, with a pan. */
const sign = () => [
  ...framed(0.98, 0.4, 0x7a4a26, CREAM),
  ...[line(-0.42, 0.22, 0.29, 0.09, RED), line(-0.09, 0.22, 0.4, 0.09, RED)],
  ...[line(-0.4, 0.09, 0.26, 0.06, SLATE), line(-0.1, 0.09, 0.14, 0.06, SLATE)],
  polished(
    post({ x: 0, z: 0 }, 0.055, 0.055, 0, 0.02, 0x59636a)
      .rotateX(Math.PI / 2)
      .translate(0.2, 0.125, 0.045),
  ),
  line(0.24, 0.115, 0.15, 0.025, INK),
]

/** The lid of a kettle, hung up by its knob. */
const lid = () => [
  polished(
    spindle(
      { x: 0, z: 0 },
      [
        ...([
          [0.17, 0],
          [0.165, 0.02],
          [0.09, 0.05],
        ] as const),
        [0, 0.06],
      ],
      ...([COPPER, 20] as const),
    )
      .rotateX(Math.PI / 2)
      .translate(0, 0.17, 0),
  ),
  polished(ball({ x: 0, z: 0.085 }, 0.17, 0.035, 0x3a2c24)),
  polished(ball({ x: 0, z: 0.02 }, 0.37, 0.022, BRASS)),
  rod(
    [
      [0, 0.37, 0.03],
      [0, 0.28, 0.05],
      [0, 0.19, 0.1],
    ],
    ...([0.008, INK] as const),
  ),
]

/** A ticket on a nail, with what is stamped on it. */
const ticket = () => [
  block({ x: -0.12, z: 0.01, width: 0.24, depth: 0.01 }, 0, 0.34, PAPER, 0),
  ...[0.25, 0.21, 0.17].map((up, i) =>
    block(
      { x: -0.08, z: 0.02, width: 0.16 - 0.03 * i, depth: 0.006 },
      ...([up, 0.014, INK, 0] as const),
    ),
  ),
  block({ x: -0.09, z: 0.02, width: 0.18, depth: 0.008 }, 0.05, 0.075, RED, 0)
    .translate(0, -0.09, 0)
    .rotateZ(0.16)
    .translate(0, 0.09, 0),
  polished(ball({ x: 0, z: 0.025 }, 0.31, 0.02, BRASS)),
]

/** Olive's note, in a frame that is far too good for it. */
const note = () => [
  ...framed(0.4, 0.34, BRASS, PAPER),
  ...[line(-0.11, 0.19, 0.22, 0.02, INK), line(-0.11, 0.13, 0.13, 0.02, INK)],
  line(0.06, 0.075, 0.04, 0.03, INK),
]

/** Gerald. */
const starter = () => [
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        ...([
          [0.1, 0],
          [0.125, 0.03],
          [0.125, 0.07],
        ] as const),
      ],
      ...([GLASS, 18] as const),
    ),
  ),
  glazed(post({ x: 0, z: 0 }, 0.126, 0.126, 0.05, 0.15, DOUGH)),
  ...(
    [
      [-0.05, 0.1, 0.018],
      [0.03, 0.14, 0.024],
      [0.07, 0.085, 0.015],
    ] as const
  ).map(([x, up, radius]) =>
    ball({ x, z: Math.sqrt(0.126 ** 2 - x * x) - 0.008 }, up, radius, 0xc9a56a),
  ),
  glazed(post({ x: 0, z: 0 }, 0.125, 0.115, 0.2, 0.05, GLASS)),
  // A cloth over it, tied with a string.
  post({ x: 0, z: 0 }, 0.155, 0.122, 0.225, 0.04, RED),
  ball({ x: 0, z: 0 }, 0.26, 0.122, RED, 0.45),
  post({ x: 0, z: 0 }, 0.128, 0.128, 0.255, 0.014, CREAM),
]

const butter = () => [
  glazed(
    block({ x: -0.17, z: -0.1, width: 0.34, depth: 0.2 }, 0, 0.03, 0xe9f0f2),
  ),
  glazed(
    block(
      { x: -0.15, z: -0.08, width: 0.3, depth: 0.16 },
      0.03,
      0.012,
      0x6f9cc0,
    ),
  ),
  block(
    { x: -0.11, z: -0.055, width: 0.2, depth: 0.11 },
    0.04,
    0.085,
    0xf6d873,
  ),
  // Everybody may have some.
  block(
    { x: 0.095, z: -0.05, width: 0.018, depth: 0.1 },
    0.042,
    0.075,
    0xffeaa0,
  )
    .translate(-0.1, -0.042, 0)
    .rotateZ(-0.5)
    .translate(0.115, 0.05, 0),
  polished(
    block(
      { x: -0.06, z: 0.09, width: 0.24, depth: 0.022 },
      0.03,
      0.01,
      0xc9d1d6,
      0,
    ),
  ),
]

/** Silas's: of tin, and as tall as a hand. */
const lighthouse = () => {
  const [top, stripes] = [0.29, [0, 0.06, 0.12, 0.18]]
  return [
    ...stripes.map((up, i) =>
      glazed(
        post(
          { x: 0, z: 0 },
          ...([0.085 - 0.008 * i, 0.079 - 0.008 * i, up, 0.06] as const),
          i % 2 ? 0xf6f0e2 : RED,
        ),
      ),
    ),
    polished(post({ x: 0, z: 0 }, 0.075, 0.075, 0.24, 0.012, INK)),
    // The lamp, which never goes out, as it never was on
    glazed(post({ x: 0, z: 0 }, 0.042, 0.042, 0.252, 0.05, 0xffd873)),
    glazed(post({ x: 0, z: 0 }, 0.058, 0.004, top + 0.008, 0.05, RED)),
  ]
}

/** Kevin's: an alarm clock that runs backwards. */
const clock = () => {
  const up = 0.14
  const disc = (radius: number, deep: number, z: number, color: number) =>
    post({ x: 0, z: 0 }, radius, radius, 0, deep, color)
      .rotateX(Math.PI / 2)
      .translate(0, up, z)
  return [
    polished(disc(0.105, 0.08, -0.04, 0x3f8f86)),
    disc(0.09, 0.006, 0.04, PAPER),
    ...[-0.06, 0.06].map((x) =>
      polished(ball({ x, z: 0 }, 0.255, 0.04, BRASS)),
    ),
    polished(ball({ x: 0, z: 0 }, 0.27, 0.016, INK)),
    ...[-0.06, 0.06].map((x) =>
      rod(
        [
          [x, 0.06, 0],
          [x * 1.2, 0.03, 0],
          [x * 1.4, 0.006, 0],
        ],
        ...([0.01, BRASS] as const),
      ),
    ),
    rod(
      [
        [-0.04, up + 0.035, 0.05],
        [0, up, 0.05],
        [0.035, up + 0.055, 0.05],
      ],
      ...([0.007, INK] as const),
    ),
  ]
}

/** Judith's: a cutting of Leonard, in an egg cup. */
const cutting = () => {
  const leaf = (x: number, up: number, tilt: number) =>
    ball({ x: 0, z: 0 }, 0, 0.05, tilt > 0 ? 0x5c9a3e : 0x4a8436)
      .scale(0.5, 1, 0.3)
      .rotateZ(tilt)
      .translate(x, up, 0)
  return [
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0.05, 0],
          [0.02, 0.03],
          [0.06, 0.06],
          [0.075, 0.11],
          [0.066, 0.112],
          [0, 0.1],
        ],
        ...([0xf1dcae, 16] as const),
      ),
    ),
    rod(
      [
        [0, 0.1, 0],
        [0.01, 0.17, 0],
        [0, 0.24, 0],
      ],
      ...([0.008, 0x5c7a3a] as const),
    ),
    ...[leaf(-0.045, 0.19, 1), leaf(0.05, 0.215, -1), leaf(-0.015, 0.275, 0.3)],
  ]
}

/** Hugo's: a rabbit that gives light, for whoever is afraid. */
const nightLight = () => {
  const [fur, glow] = [0xfbeee0, 0xffd98a]
  return [
    glazed(post({ x: 0, z: 0 }, 0.085, 0.08, 0, 0.025, 0x9fc0dc)),
    glazed(ball({ x: 0, z: 0 }, 0.09, 0.08, glow, 0.95)),
    glazed(ball({ x: 0, z: 0.01 }, 0.19, 0.06, fur)),
    ...[-1, 1].flatMap((side) => [
      ball({ x: 0, z: 0 }, 0, 0.06, fur)
        .scale(0.32, 1, 0.3)
        .rotateZ(-side * (side > 0 ? 0.7 : 0.12))
        .translate(side * (side > 0 ? 0.06 : 0.03), side > 0 ? 0.27 : 0.285, 0),
      ball({ x: side * 0.022, z: 0.064 }, 0.2, 0.008, INK),
    ]),
    ball({ x: 0, z: 0.07 }, 0.18, 0.009, 0xe08a8a),
  ]
}

/** Stanley's: he and the owner, but for a thumb. */
const photograph = () => [
  ...framed(0.27, 0.3, 0x6b2234, 0xd8c39a),
  // Him, with his mouth wide open
  ...[
    ball({ x: -0.055, z: 0.03 }, 0.175, 0.034, 0xd18a78, 0.9),
    block(
      { x: -0.1, z: 0.035, width: 0.085, depth: 0.012 },
      ...([0.05, 0.095, 0x8a2f45, 0.005] as const),
    ),
  ],
  block(
    { x: 0.015, z: 0.035, width: 0.07, depth: 0.012 },
    ...([0.05, 0.07, 0x4a4650, 0.005] as const),
  ),
  // The thumb, from the corner
  ball({ x: 0, z: 0 }, 0, 0.05, 0xefc3a4)
    .scale(0.75, 1.25, 0.32)
    .rotateZ(0.6)
    .translate(0.05, 0.19, 0.05),
]

type Kept = Readonly<{
  id: KeepsakeId
  /** How far along the wall its middle is, from the desk to the back, in tiles. */
  along: number
  /** Over the floor. It stands on the shelf if it isn't given. */
  up?: number
  shapes: () => readonly BufferGeometry[]
}>

const SHELF = { top: 0.98, from: 0.14, to: 2.66, deep: 0.3 }
/** What hangs over the shelf hangs at least so high. */
const HANGS = 1.43

export const KEPT: readonly Kept[] = [
  { id: "sign", along: 2.05, up: HANGS, shapes: sign },
  { id: "lid", along: 1.32, up: HANGS, shapes: lid },
  { id: "ticket", along: 0.93, up: HANGS + 0.03, shapes: ticket },
  { id: "note", along: 0.45, up: HANGS + 0.03, shapes: note },
  { id: "starter", along: 0.38, shapes: starter },
  { id: "butter", along: 0.8, shapes: butter },
  { id: "lighthouse", along: 1.2, shapes: lighthouse },
  { id: "clock", along: 1.5, shapes: clock },
  { id: "cutting", along: 1.8, shapes: cutting },
  { id: "nightLight", along: 2.1, shapes: nightLight },
  { id: "photograph", along: 2.44, shapes: photograph },
]

/** The board, of which one never sees what holds it up. */
const shelf = () => {
  const { from, to, deep, top } = SHELF
  const board = { x: (from - to) / 2, z: 0, width: to - from, depth: deep }
  return [varnished(block(board, top - 0.045, 0.045, WALNUT.front))]
}

export const createKeepsakesView = ({
  world,
  config: { unitsPerTile },
  meshOf,
}: Stage): MoreView => {
  const group = new Group()
  const room = roomAt(world, world.desk)
  // The desk begins at that wall.
  const desk = world.rooms[room].furniture.find(({ kind }) => kind === "desk")
  const put = (
    name: string,
    shapes: readonly BufferGeometry[],
    along: number,
    up: number,
    out: number,
  ) => {
    const mesh = meshOf(join(shapes).rotateY(Math.PI / 2), `kept: ${name}`)
    if (desk)
      mesh.position.set(
        desk.x / unitsPerTile + out,
        up,
        desk.y / unitsPerTile - along,
      )
    group.add(mesh)
    return mesh
  }
  const { from, to, top, deep } = SHELF
  put("shelf", shelf(), (from + to) / 2, 0, 0)
  const things = KEPT.map(({ id, along, up, shapes }) => ({
    id,
    mesh: put(
      id,
      ...([shapes(), along, up ?? top] as const),
      up === undefined ? deep / 2 : 0,
    ),
  }))
  return {
    mesh: group,
    show({ town }: WholeState, shown: readonly string[]) {
      const made = town?.stories?.made ?? []
      group.visible =
        made.length > 0 && desk !== undefined && shown.includes(room)
      for (const { id, mesh } of things) mesh.visible = made.includes(id)
    },
  }
}
