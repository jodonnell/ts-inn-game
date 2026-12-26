import type { BufferGeometry } from "three"
import type { Config } from "@/src/sim/config"
import type { Floor, RoomMap } from "@/src/sim/world"
import { areaOf, overlap } from "./areas"
import { barePatchShapes } from "./barePatches"
import type { Condition } from "./condition"
import { panelsAlong, stretches, type Span } from "./layout"
import type { Pattern } from "@/src/shared/render/patterns"
import {
  block,
  cover,
  cutout,
  mixed,
  raised,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"
import { WALL_HEIGHT } from "./view"
import {
  archOf,
  drawnWalls,
  RAIL,
  wallFaces,
  type DrawnWall,
  type WallFace,
} from "./walls"

/*
 * What walls look like: plaster over wood panels, or over tiles, with a rail
 * in between and a dark cap on top.
 */

/** What the caps of walls are painted with. */
export const CAPS = 0x8d6a60
/** What rails and the frames of doors are made of. */
export const TRIM = 0x7e4c40

type Look = Readonly<{
  /** Over the rail, and then under it. */
  upper: Readonly<{ color: number; pattern: Pattern; gloss: number }>
  lower: Readonly<{ color: number; isTiled: boolean }>
  rail: number
  /** The outside of the low walls in front. */
  outside: number
  /** Of stone, outside, under a cap of this colour: it has no panels or plaster. */
  stone?: Readonly<{ cap: number }>
  /** Its paint is chipped. */
  isWorn?: boolean
}>

const LOOKS: Readonly<Record<Floor["kind"], Look>> = {
  hallway: {
    upper: { color: 0xf0dcb8, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x64403a, isTiled: false },
    ...{ rail: TRIM, outside: 0x664845 },
  },
  bedroom: {
    upper: { color: 0xecdcb9, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x68443a, isTiled: false },
    ...{ rail: TRIM, outside: 0x6a4b47 },
  },
  bathroom: {
    upper: { color: 0xaeb283, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0xf1ecd8, isTiled: true },
    ...{ rail: 0x7d7a4c, outside: 0x625049 },
  },
  manager: {
    upper: { color: 0xe8cf9f, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x624238, isTiled: false },
    ...{ rail: TRIM, outside: 0x64463c },
  },
  lobby: {
    upper: { color: 0xf4e2c0, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x663e39, isTiled: false },
    ...{ rail: TRIM, outside: 0x6c4a46 },
  },
  kitchen: {
    upper: { color: 0xe9d9a8, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0xeae3cf, isTiled: true },
    ...{ rail: 0x6f7f73, outside: 0x625049 },
  },
  passage: {
    upper: { color: 0xf0dcb8, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x5b3b36, isTiled: false },
    ...{ rail: TRIM, outside: 0x664845 },
  },
  // Bottle green over dark wood
  bar: {
    upper: { color: 0x5f7a5c, pattern: "plaster", gloss: 0.15 },
    lower: { color: 0x4d2c26, isTiled: false },
    ...{ rail: 0x5c3228, outside: 0x4f3630 },
  },
  cellar: {
    upper: { color: 0x8a7f72, pattern: "cobbles", gloss: 0 },
    lower: { color: 0x8a7f72, isTiled: false },
    ...{ rail: 0x5d4333, outside: 0x4f4740 },
    stone: { cap: 0x6f665c },
  },
  // Low walls of old brown stone, wet with rain
  street: {
    upper: { color: 0x8a7f72, pattern: "cobbles", gloss: 0.5 },
    lower: { color: 0x8a7f72, isTiled: false },
    ...{ rail: 0x8a7f72, outside: 0x6f665c },
    stone: { cap: 0xa39a8e },
  },
}

/**
 * What they look like once nobody has painted them for years. Guest rooms have old
 * paper then, in place of plaster.
 */
const wornLook = (kind: Floor["kind"]): Look => {
  const look = LOOKS[kind]
  if (look.stone) return look
  const { upper, lower } = look
  const isPapered = kind === "bedroom"
  return {
    ...look,
    upper: {
      color: isPapered ? 0xdfd0ac : mixed(upper.color, 0xb9a888, 0.25),
      ...({ pattern: isPapered ? "wallpaper" : "stained", gloss: 0 } as const),
    },
    lower: { ...lower, color: mixed(lower.color, 0xa08a78, 0.22) },
    rail: mixed(look.rail, 0xa08a78, 0.15),
    isWorn: true,
  }
}

const lookOf = (kind: Floor["kind"], condition: Condition) =>
  condition === "worn" ? wornLook(kind) : LOOKS[kind]

const SATIN = 0.5
const CAP = 0.07
/** The moulding right under the cap of a tall wall: from here up to it. */
export const MOULDING = WALL_HEIGHT - CAP - 0.06
const SKIRTING = 0.12
const PANEL = { width: 0.62, post: 0.05 }

/** A flat piece on a wall, from and to along it, that comes `out` so far. */
const pieceOn = (
  { facing, wall }: WallFace,
  { from, to }: Span,
  out: number,
): Area =>
  facing === "south"
    ? { x: from, z: wall, width: to - from, depth: out }
    : { x: wall, z: from, width: out, depth: to - from }

/** The outline of the plaster around the arch of a door, up to this height. */
const roundDoor = (
  { from, to }: Span,
  top: number,
  facing: WallFace["facing"],
): Corner[] => {
  // On a wall that faces east, what is to the north is to the right.
  const [left, right] = facing === "south" ? [from, to] : [-to, -from]
  const middle = (left + right) / 2
  const { bottom } = RAIL
  const arch = archOf().map(([aside, up]): Corner => [middle + aside, up])
  return [
    [left, bottom],
    [arch[0][0], bottom],
    ...arch,
    [arch.at(-1)![0], bottom],
    [right, bottom],
    [right, top],
    [left, top],
  ]
}

const faceShapes = (face: WallFace, condition: Condition): BufferGeometry[] => {
  const { height, facing, doors } = face
  const { upper, lower, rail, stone, isWorn } = lookOf(face.kind, condition)
  /** What wood that is painted is covered with. */
  const painted: readonly [Pattern, number] = isWorn
    ? ["wornWood", 0.15]
    : ["plain", SATIN]
  const top = height - CAP
  const isLow = height < RAIL.bottom
  const lowerTop = isLow ? top : RAIL.bottom
  const free = stretches(face, doors)
  const strip = (
    span: Span,
    ...[bottom, to, out, color]: [number, number, number, number]
  ) =>
    cover(
      block(pieceOn(face, span, out), bottom, to - bottom, color, 0),
      ...painted,
    )

  const panels = (span: Span) => {
    const { post } = PANEL
    const spans = panelsAlong(span, PANEL.width)
    return [
      strip(span, SKIRTING, lowerTop, 0.012, lower.color),
      // Wood around each panel
      strip(span, lowerTop - post, lowerTop, 0.03, lower.color),
      strip(span, SKIRTING, SKIRTING + post, 0.03, lower.color),
      ...[span.from, ...spans.map(({ to }) => to)].map((at) =>
        strip(
          {
            from: Math.max(span.from, at - post),
            to: Math.min(span.to, at + post),
          },
          ...([SKIRTING, lowerTop, 0.03, lower.color] as const),
        ),
      ),
      ...spans.map(({ from, to }) => {
        const inner = { from: from + post + 0.02, to: to - post - 0.02 }
        const bottom = SKIRTING + post + 0.02
        const tall = lowerTop - post - 0.02 - bottom
        const area = pieceOn(face, inner, 0.034)
        return cover(
          raised(area, bottom, tall, lower.color, facing, 0.035),
          ...painted,
        )
      }),
    ]
  }
  const tiles = (span: Span) =>
    cover(
      block(pieceOn(face, span, 0.015), 0, lowerTop, lower.color, 0),
      ...(["glazed", 1] as const),
    )

  /** The wall around the arch of each door, but not where that is, which may be a way through. */
  const aroundDoors = () =>
    doors.map((span) => {
      const around = cutout(
        roundDoor(span, top, facing),
        ...([0, 0.004, upper.color] as const),
      )
      if (facing === "south") around.translate(0, 0, face.wall)
      else around.rotateY(Math.PI / 2).translate(face.wall, 0, 0)
      return cover(around, upper.pattern, upper.gloss)
    })

  if (stone) {
    return [
      ...free.map((span) =>
        cover(
          block(pieceOn(face, span, 0.012), 0, top, lower.color, 0),
          ...([upper.pattern, upper.gloss] as const),
        ),
      ),
      // A beam lies on a tall one.
      ...(isLow
        ? []
        : [...aroundDoors(), strip(face, MOULDING, top, 0.035, rail)]),
    ]
  }
  // The end of a low wall in a doorway is finished like the frame of a door.
  if (isLow && face.to - face.from <= 1) {
    return [
      strip(face, 0, top, 0.012, TRIM),
      strip(face, 0, 0.14, 0.035, TRIM),
      cover(
        raised(
          pieceOn(face, { from: face.from + 0.14, to: face.to - 0.14 }, 0.03),
          ...([0.19, top - 0.24, TRIM, facing, 0.03] as const),
        ),
        ...(["plain", SATIN] as const),
      ),
    ]
  }
  return [
    ...free.flatMap((span) => [
      ...(lower.isTiled ? [tiles(span)] : panels(span)),
      strip(
        span,
        ...([0, SKIRTING, 0.045] as const),
        lower.isTiled ? rail : lower.color,
      ),
      ...(isLow
        ? []
        : [strip(span, RAIL.bottom, RAIL.bottom + RAIL.height, 0.06, rail)]),
    ]),
    ...(isLow
      ? []
      : [
          ...[...free.map((span) => ({ span, bottom: RAIL.bottom }))].map(
            ({ span, bottom }) =>
              cover(
                block(
                  pieceOn(face, span, 0.004),
                  ...([bottom, top - bottom, upper.color, 0] as const),
                ),
                ...([upper.pattern, upper.gloss] as const),
              ),
          ),
          ...aroundDoors(),
          // Under the cap
          strip(face, MOULDING, top, 0.035, TRIM),
        ]),
  ]
}

/** How far caps come out: over the outside of a wall, and into the room. */
const LIP = { outside: 0.03, low: 0.03, high: 0.07 }

/**
 * The walls themselves, each with its cap. `others` are walls beside them,
 * drawn with them or not.
 */
export const wallBodies = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
  others: readonly DrawnWall[] = walls,
) => {
  const floors = room.floors.map((floor) => areaOf(floor, config))
  const isOver = (strip: Area, areas: readonly Area[]) =>
    areas.some((each) => overlap(strip, each))
  const besides = [...walls, ...others].map(({ area }) => area)
  return walls.flatMap(({ area, height, kind, bottom = -0.1 }) => {
    const { x, z, width, depth } = area
    const top = height - CAP
    // One sees only the south and east sides. The outside stands back from the
    // cap, as that goes no further than the wall, and in a room the cap goes on.
    const [south, east] = [
      { x, z: z + depth, width, depth: 0.01 },
      { x: x + width, z, width: 0.01, depth },
    ].map((strip) => {
      if (isOver(strip, floors)) {
        return { back: 0, out: height < RAIL.bottom ? LIP.low : LIP.high }
      }
      return { back: isOver(strip, besides) ? 0 : LIP.outside, out: 0 }
    })
    const body = { x, z, width: width - east.back, depth: depth - south.back }
    const cap = { x, z, width: width + east.out, depth: depth + south.out }
    const { outside, stone } = LOOKS[kind]
    return [
      block(body, bottom, top - bottom, outside, 0),
      cover(block(cap, top, CAP, stone?.cap ?? CAPS, 0), "plain", SATIN),
    ]
  })
}

/** What is seen of the sides of walls that face into the room. */
export const wallFaceShapes = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
  condition: Condition = "good",
) => {
  const faces = wallFaces(room, config, walls)
  return [
    ...(condition === "worn"
      ? barePatchShapes(
          room,
          config,
          faces,
          (kind) => wornLook(kind).upper.color,
        )
      : []),
    ...faces.flatMap((face) => faceShapes(face, condition)).reverse(),
  ]
}

/** Those in front come first, so that little is drawn and then hidden. */
export const wallShapes = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
  others: readonly DrawnWall[] = walls,
  condition: Condition = "good",
) => [
  ...wallFaceShapes(room, config, walls, condition),
  ...wallBodies(room, config, walls, others),
]

/**
 * What walls stand on in a room whose floor is so much lower than its doors: the same wall,
 * from there up to the level of those.
 */
export const wallFoots = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[],
  deep: number,
) => [
  ...wallFaces(room, config, walls).map((face) => {
    const { upper, lower } = LOOKS[face.kind]
    const area = pieceOn(face, face, 0.012)
    return cover(
      block(area, -deep, deep, lower.color, 0),
      ...([upper.pattern, upper.gloss] as const),
    )
  }),
  ...walls.map(({ area, kind }) =>
    block(area, -deep - 0.1, deep, LOOKS[kind].outside, 0),
  ),
]
