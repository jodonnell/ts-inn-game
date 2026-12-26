import { randomFrom } from "@/src/shared/sim/random"
import type { BufferGeometry } from "three"
import type { Config } from "@/src/sim/config"
import type { OnWall, RoomMap } from "@/src/sim/world"
import { stretches, type Span } from "./layout"
import {
  block,
  cover,
  cutout,
  join,
  mixed,
  surface,
  type Corner,
} from "@/src/shared/render/shapes"
import { RAIL, wallFaces, type WallFace } from "./walls"

/*
 * Where the plaster of an old wall has come off, down to the laths under it, or was
 * boarded up. Only on tall walls, where nothing hangs and no door is.
 */

type BarePatch = Span &
  Pick<WallFace, "facing" | "wall" | "kind"> &
  Readonly<{
    bottom: number
    top: number
    /** From 0 to 1, for its outline. */
    look: number
    isBoarded: boolean
  }>

/** One for so many tiles of wall that is free, and how far off all else they are. */
const EACH = 6
/** How likely one is where there is room for it, after the first two of a room. */
const LIKELY = 0.62
const CLEAR = 0.12
const LOWEST = RAIL.bottom + RAIL.height + 0.1

/** What hangs on a wall, or is let into it: from where to where along it. */
const spansOn = (
  { windows, lamps, scenery }: RoomMap,
  { facing, wall }: WallFace,
  { unitsPerTile }: Config,
): Span[] => {
  const all: readonly (OnWall & Readonly<{ width?: number }>)[] = [
    ...windows,
    ...lamps,
    ...scenery.hanging,
  ]
  return all
    .filter((each) => each.facing === facing)
    .map(({ x, y, width = 0.4 * unitsPerTile }) => ({
      ...(facing === "south" ? { along: x, at: y } : { along: y, at: x }),
      half: width / 2,
    }))
    .filter(({ at }) => Math.abs(at / unitsPerTile - wall) < 0.1)
    .map(({ along, half }) => ({
      from: (along - half) / unitsPerTile - CLEAR,
      to: (along + half) / unitsPerTile + CLEAR,
    }))
}

export const barePatchesIn = (room: RoomMap, config: Config): BarePatch[] => {
  // Its walls are of stone.
  if (room.floors[0].kind === "cellar") return []
  const random = randomFrom(
    Math.round((room.x * 11 + room.y * 5) / config.unitsPerTile) + 3,
  )
  random()
  const tall = wallFaces(room, config).filter(({ height }) => height > LOWEST)
  let count = 0
  return tall.flatMap((face) => {
    const { facing, wall, kind } = face
    // Clear of its ends too, where the cobwebs are
    const inner = { from: face.from + 0.9, to: face.to - 0.9 }
    const doors = face.doors.map(({ from, to }) => ({
      from: from - CLEAR,
      to: to + CLEAR,
    }))
    const free = stretches(inner, [...doors, ...spansOn(room, face, config)])
    return free
      .filter(({ from, to }) => to - from > 0.7)
      .flatMap(({ from, to }) => {
        const many = Math.max(1, Math.round((to - from) / EACH))
        const share = (to - from) / many
        return Array.from({ length: many }, (_, i): BarePatch[] => {
          const wide = Math.min(share, 0.55 + 0.75 * random() ** 1.5)
          const start = from + i * share + random() * (share - wide)
          const tallness = 0.32 + 0.3 * random()
          const bottom = LOWEST + random() * (1.68 - LOWEST - tallness)
          if (random() > LIKELY && count >= 2) return []
          count += 1
          return [
            {
              ...{ facing, wall, kind, from: start, to: start + wide },
              ...{ bottom, top: bottom + tallness, look: random() },
              isBoarded: count % 3 === 0,
            },
          ]
        }).flat()
      })
  })
}

const LATH = 0x9c7a55
const BEHIND = 0x33241c
/** The edge of the plaster, or of the paper, as it is seen round a patch. */
const PLASTER = 0xb9ab92
/** Of one rough board, and of the next. */
export const BOARDS = [0x9a7650, 0x86623f] as const
const NAIL = 0x2b2523

/** An outline that is nowhere even, with its middle at 0, this much larger. */
const ragged = (
  [half, up]: readonly [number, number],
  look: number,
  larger = 0,
): Corner[] => {
  const random = randomFrom(Math.floor(look * 9973) + 1)
  random()
  return Array.from({ length: 15 }, (_, i): Corner => {
    const turn = (i / 15) * 2 * Math.PI
    const far = 0.78 + 0.22 * random()
    const [x, y] = [Math.cos(turn), Math.sin(turn)]
    // Between an oval and a rectangle
    const square = 1 / Math.max(Math.abs(x), Math.abs(y)) ** 0.5
    return [
      x * square * far * (half * 0.9 - 0.035) + Math.sign(x) * larger,
      y * square * far * (up * 0.9 - 0.035) + Math.sign(y) * larger,
    ]
  })
}

/** Laths behind the plaster, as far as the patch goes at the height of each. */
const laths = (outline: readonly Corner[], half: number, up: number) => {
  const reach = (y: number) => {
    const crossings = outline.flatMap(([x, height], i) => {
      const [nextX, next] = outline[(i + 1) % outline.length]
      if (height > y === next > y) return []
      return [x + ((y - height) / (next - height)) * (nextX - x)]
    })
    return [Math.min(...crossings), Math.max(...crossings)] as const
  }
  const count = Math.floor((2 * up) / 0.085)
  return Array.from({ length: count }, (_, i) => -up + (i + 0.5) * 0.085)
    .map((y) => ({ y, ends: [reach(y - 0.024), reach(y + 0.024)] }))
    .flatMap(({ y, ends }) => {
      const from = Math.max(...ends.map(([start]) => start), -half)
      const to = Math.min(...ends.map(([, end]) => end), half)
      if (!(to - from > 0.06)) return []
      return [
        cover(
          block(
            { x: from, z: 0.0075, width: to - from, depth: 0.004 },
            ...([y - 0.024, 0.048, LATH, 0] as const),
          ),
          "wornWood",
          0,
        ),
      ]
    })
}

/** A strip that hangs from the top of a patch, with its end rolled up. */
const flap = (half: number, up: number, look: number, color: number) => {
  const wide = 0.16 + 0.08 * look
  const at = (look - 0.5) * half
  const long = Math.min(0.3, up * 1.1)
  return cover(
    surface(
      5,
      8,
      (u, v) => {
        const down = 1 - v
        const out = 0.012 + 0.1 * down ** 2
        return [
          at + (u - 0.5) * wide * (1 - 0.35 * down) + 0.05 * down,
          up * 0.82 - long * (down - 0.25 * down ** 4),
          out + 0.02 * Math.sin(Math.PI * u),
        ]
      },
      (_, v) =>
        v < 0.35 ? mixed(color, 0xffffff, 0.2) : mixed(color, 0x7d6c50, 0.25),
    ),
    "plain",
    0,
  )
}

/** A rough board from one side of 0 to the other, this far out, with a nail at each end. */
export const nailedBoard = (
  width: number,
  out: number,
  color: number,
  tall = 0.15,
) => [
  cover(
    block(
      { x: -width / 2, z: out, width, depth: 0.022 },
      ...([-tall / 2, tall, color, 0.004] as const),
    ),
    ...(["wood", 0.1] as const),
  ),
  ...[-1, 1].map((side) =>
    block(
      {
        ...{ x: side * (width / 2 - 0.06) - 0.013, z: out + 0.023 },
        ...{ width: 0.026, depth: 0.004 },
      },
      ...([-0.013, 0.026, NAIL, 0] as const),
    ),
  ),
]

const boarded = (half: number, up: number, look: number) =>
  [-0.5, 0.48].flatMap((share, i) => {
    const tilt = (i ? -1 : 1) * (0.03 + 0.07 * look)
    const board = nailedBoard(
      ...([2 * half * 0.96, 0.013 + 0.012 * i, BOARDS[i]] as const),
    )
    return board.map((shape) => shape.rotateZ(tilt).translate(0, share * up, 0))
  })

/** The bare patches on these faces of the walls, with paper of this colour. */
export const barePatchShapes = (
  room: RoomMap,
  config: Config,
  faces: readonly WallFace[],
  colorOf: (kind: WallFace["kind"]) => number,
): BufferGeometry[] =>
  barePatchesIn(room, config)
    .filter((patch) =>
      faces.some(
        ({ facing, wall, from, to }) =>
          facing === patch.facing &&
          Math.abs(wall - patch.wall) < 0.01 &&
          patch.from >= from &&
          patch.to <= to,
      ),
    )
    .map(({ facing, wall, kind, from, to, bottom, top, look, isBoarded }) => {
      const [half, up] = [(to - from) / 2, (top - bottom) / 2]
      const outline = ragged([half, up], look)
      const shape = join([
        cutout(ragged([half, up], look, 0.028), 0, 0.0055, PLASTER),
        cutout(outline, 0.0055, 0.0015, BEHIND),
        ...laths(outline, half, up),
        ...(isBoarded
          ? boarded(half, up, look)
          : look > 0.4
            ? [flap(half, up, look, colorOf(kind))]
            : []),
      ])
      const [along, height] = [(from + to) / 2, (bottom + top) / 2]
      return facing === "south"
        ? shape.translate(along, height, wall)
        : shape.rotateY(Math.PI / 2).translate(wall, height, along)
    })
