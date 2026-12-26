import { RingGeometry, type BufferGeometry } from "three"
import { CONFIG } from "@/src/sim/config"
import { randomFrom } from "@/src/shared/sim/random"
import type { Floor, Hanging, RoomMap } from "@/src/sim/world"
import { floorBefore } from "./areas"
import { clockFace } from "./clocks"
import type { Condition } from "./condition"
import { curtains, CURTAINS, valance } from "./curtains"
import { jacket, noticeboard, shelf } from "./managerThings"
import { dartboard } from "./barRoom"
import { board, EYES, FRAMES, GILT, picture } from "./paintings"
import {
  BRASS,
  cover,
  cutout,
  glazed,
  paint,
  polished,
  rod,
  spindle,
  surface,
  turnedSouth,
  varnished,
  type Corner,
} from "@/src/shared/render/shapes"
import { stirring } from "./stirring"
import { toiletries } from "./supplies"
import { putOnWall } from "./windowsAndLamps"
import { faded } from "./wear"

/*
 * What hangs on walls, only to be looked at. Each is built as if on a wall that
 * faces south, around the middle of it on the floor, and lies flat against it.
 */

export type Room = Floor["kind"]

/** Tall and round at its ends, in a gilt ring. */
const mirror = (width: number) => {
  const [half, up, middle] = [width / 2, 0.3, 1.2]
  const ring = (from: number, to: number, out: number, color: number) =>
    paint(
      new RingGeometry(from, to, 32)
        .scale(half, up, 1)
        .translate(0, middle, out),
      color,
    )
  const frame = surface(
    32,
    4,
    (u, v) => {
      const turn = u * 2 * Math.PI
      const out = 1 - 0.2 * v
      return [
        out * half * Math.cos(turn),
        middle + out * up * Math.sin(turn),
        0.012 + 0.035 * Math.sin(Math.PI * v),
      ]
    },
    GILT,
  )
  const streak = (from: number, wide: number): Corner[] => [
    [from * half, middle - 0.45 * up],
    [(from + wide) * half, middle - 0.45 * up],
    [(from + wide + 0.42) * half, middle + 0.5 * up],
    [(from + 0.42) * half, middle + 0.5 * up],
  ]
  return [
    cover(frame, "plain", 2.2),
    glazed(ring(0, 0.84, 0.014, 0x9fbcc9)),
    ...[streak(-0.5, 0.2), streak(-0.2, 0.08)].map((corners) =>
      glazed(cutout(corners, 0.0145, 0.0005, 0xd3e4ea)),
    ),
  ]
}

/** A row of hooks, with a coat, a scarf and a hat. */
const hooks = (width: number) => {
  const half = width / 2
  const line = 1.5
  const at = [-0.36, -0.12, 0.12, 0.36].map((share) => share * width)
  const coat = surface(
    14,
    8,
    (u, v) => {
      const across = 2 * u - 1
      // Sloping shoulders, and wider towards its hem
      const wide = 0.05 + 0.1 * Math.min(1, (1 - v) * 7) + 0.04 * (1 - v)
      const slope = 0.1 * Math.abs(across) * v ** 6
      const fold = 0.014 * Math.cos(across * 9) * (1 - v)
      return [
        at[0] + 0.085 + across * wide,
        0.72 + v * (line - 0.74) - slope,
        0.03 + 0.1 * (1 - across ** 4) * (1 - 0.35 * v) + fold,
      ]
    },
    0x33507c,
  )
  const buttons = [0.86, 0.98, 1.1].map((y) =>
    polished(
      turnedSouth(
        [at[0] + 0.1, y, 0.148],
        [
          [0.014, 0],
          [0.014, 0.01],
          [0, 0.012],
        ],
        BRASS,
        6,
      ),
    ),
  )
  const scarf = [-0.028, 0.03].map((by, i) =>
    surface(
      4,
      8,
      (u, v) => [
        at[2] + by + (u - 0.5) * 0.075,
        0.92 + 0.07 * i + v * (line - 0.93 - 0.07 * i),
        0.05 +
          0.02 * i +
          0.012 * Math.sin(v * 9 + i) +
          0.015 * Math.sin(Math.PI * u),
      ],
      i ? 0xd9574a : 0xbe4338,
    ),
  )
  const hat = [
    spindle(
      { x: 0, z: 0 },
      [
        [0.1, 0],
        [0.135, 0.004],
        [0.1, 0.014],
        [0.086, 0.02],
        [0.08, 0.085],
        [0.05, 0.1],
        [0, 0.094],
      ],
      0x6a4a35,
      16,
    ),
    spindle(
      { x: 0, z: 0 },
      [
        [0.089, 0.018],
        [0.086, 0.04],
      ],
      0xbe4338,
      16,
    ),
  ].map((shape) =>
    shape
      .scale(1, 1, 1)
      .rotateX(1.25)
      .translate(at[3] - 0.05, line - 0.04, 0.055),
  )
  return [
    varnished(
      board(
        [-half, half],
        [line - 0.06, line + 0.07],
        0,
        0.035,
        0x7b4528,
        0.014,
      ),
    ),
    ...at.map((x) =>
      polished(
        rod(
          [
            [x, line + 0.02, 0.035],
            [x, line - 0.03, 0.08],
            [x, line - 0.02, 0.11],
            [x, line + 0.02, 0.115],
          ],
          0.011,
          BRASS,
          6,
        ),
      ),
    ),
    ...[coat, ...buttons, ...scarf, ...hat],
  ]
}

/**
 * Counts the pictures of a kind along a room's walls. Rooms start at different
 * ones, by where they are in the inn.
 */
const numberOf = (piece: Hanging, { x, y, scenery }: RoomMap) =>
  scenery.hanging.filter(({ kind }) => kind === piece.kind).indexOf(piece) +
  Math.round((x + y) / CONFIG.unitsPerTile)

const shapesOf = (piece: Hanging, room: RoomMap, kind: Room) => {
  const width = piece.width / CONFIG.unitsPerTile
  switch (piece.kind) {
    case "valance":
    case "curtains": {
      const window = room.windows.find(
        ({ x, y }) => x === piece.x && y === piece.y,
      )
      if (!window) return []
      if (piece.kind === "valance") {
        return valance(width, window.sill, CURTAINS[kind])
      }
      const glass = window.width / CONFIG.unitsPerTile
      return curtains(width, glass, window.sill, CURTAINS[kind])
    }
    case "mirror":
      return mirror(width)
    case "hooks":
      return hooks(width)
    case "jacket":
      return jacket(width)
    case "clock":
      return clockFace(width)
    case "shelf":
      return shelf(width)
    case "notes":
      return noticeboard(width)
    case "dartboard":
      return dartboard(width)
    case "toiletries":
      return toiletries(width)
    default:
      return picture(width, FRAMES[piece.kind], numberOf(piece, room))
  }
}

/** How far off straight a picture hangs, one way or the other, in radians. */
const ASKEW = { least: 0.045, most: 0.13 }
/** What it hangs from, over its middle. */
const HOOK = EYES + 0.36

/** What stirs in a draught: see `stirring.ts`. */
const isCloth = ({ kind }: Hanging) => kind === "curtains" || kind === "valance"

/** As it is once nobody looks after it: a picture is askew, and cloth has faded. */
const neglected = (shape: BufferGeometry, piece: Hanging) => {
  const { kind, x, y } = piece
  if (isCloth(piece)) return faded(shape)
  if (!(kind in FRAMES)) return shape
  const turn = randomFrom(Math.round((x + 3 * y) / 100))
  turn()
  const { least, most } = ASKEW
  const side = turn() < 0.5 ? -1 : 1
  return shape
    .translate(0, -HOOK, 0)
    .rotateZ(side * (least + turn() * (most - least)))
    .translate(0, HOOK, 0)
}

/** What hangs in a room, or in a part of it, which is of the `whole` room. */
export const hangingShapes = (
  room: RoomMap,
  whole: RoomMap = room,
  condition: Condition = "good",
): BufferGeometry[] =>
  room.scenery.hanging.flatMap((piece) => {
    const shapes = shapesOf(piece, whole, floorBefore(room, piece))
    const worn =
      condition === "worn"
        ? shapes.map((each) => neglected(each, piece))
        : shapes
    return stirring(worn, piece, isCloth(piece)).map((shape) =>
      putOnWall(shape, piece),
    )
  })
