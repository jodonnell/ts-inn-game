import type { BufferGeometry } from "three"
import type { Config } from "@/src/sim/config"
import type { Floor, RoomMap } from "@/src/sim/world"
import { areaOf, overlap } from "./areas"
import { panelsAlong, stretches, type Span } from "./layout"
import type { Pattern } from "./patterns"
import { block, cover, raised, type Area } from "./shapes"
import { WALL_HEIGHT } from "./view"
import {
  DOOR,
  drawnWalls,
  RAIL,
  wallFaces,
  type DrawnWall,
  type WallFace,
} from "./walls"

/*
 * What walls look like: paper over wood panels, or paint over tiles, with a
 * rail in between and a pale cap on top.
 */

/** What caps, rails and the frames of doors are painted with. */
export const TRIM = 0xf8e5c8

type Look = Readonly<{
  /** Over the rail, and then under it. */
  upper: Readonly<{ color: number; pattern: Pattern; gloss: number }>
  lower: Readonly<{ color: number; isTiled: boolean }>
  rail: number
  /** The outside of the low walls in front. */
  outside: number
  /** Of stone, outside, under a cap of this colour: it has no panels or paper. */
  stone?: Readonly<{ cap: number }>
}>

const LOOKS: Readonly<Record<Floor["kind"], Look>> = {
  hallway: {
    upper: { color: 0xdb9488, pattern: "stripes", gloss: 0.35 },
    lower: { color: 0x2f6454, isTiled: false },
    ...{ rail: TRIM, outside: 0xb07a70 },
  },
  bedroom: {
    upper: { color: 0xa6c9e0, pattern: "sprigs", gloss: 0.35 },
    lower: { color: 0x4f7896, isTiled: false },
    ...{ rail: TRIM, outside: 0x7c9db4 },
  },
  bathroom: {
    upper: { color: 0x93c2b6, pattern: "plain", gloss: 0.15 },
    lower: { color: 0xf1f8fa, isTiled: true },
    ...{ rail: 0x5a8ca8, outside: 0xcfc4b2 },
  },
  manager: {
    upper: { color: 0xe0bd7a, pattern: "sprigs", gloss: 0.35 },
    lower: { color: 0x7d4a35, isTiled: false },
    ...{ rail: TRIM, outside: 0xb8965e },
  },
  lobby: {
    upper: { color: 0xe3c193, pattern: "stripes", gloss: 0.35 },
    lower: { color: 0x7a3f3c, isTiled: false },
    ...{ rail: TRIM, outside: 0xb59a76 },
  },
  // Low walls of old brown stone, wet with rain
  street: {
    upper: { color: 0x8a7f72, pattern: "cobbles", gloss: 0.5 },
    lower: { color: 0x8a7f72, isTiled: false },
    ...{ rail: 0x8a7f72, outside: 0x6f665c },
    stone: { cap: 0xa39a8e },
  },
}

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

const faceShapes = (face: WallFace): BufferGeometry[] => {
  const { height, facing, doors } = face
  const { upper, lower, rail } = LOOKS[face.kind]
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
      "plain",
      SATIN,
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
          ...(["plain", SATIN] as const),
        )
      }),
    ]
  }
  const tiles = (span: Span) =>
    cover(
      block(pieceOn(face, span, 0.015), 0, lowerTop, lower.color, 0),
      ...(["glazed", 1] as const),
    )

  if (LOOKS[face.kind].stone) {
    return free.map((span) =>
      cover(
        block(pieceOn(face, span, 0.012), 0, top, lower.color, 0),
        ...([upper.pattern, upper.gloss] as const),
      ),
    )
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
          // Not where a door is, which may be a way through the wall
          ...[
            ...free.map((span) => ({ span, bottom: RAIL.bottom })),
            ...face.doors.map((span) => ({ span, bottom: DOOR.height })),
          ].map(({ span, bottom }) =>
            cover(
              block(
                pieceOn(face, span, 0.004),
                ...([bottom, top - bottom, upper.color, 0] as const),
              ),
              ...([upper.pattern, upper.gloss] as const),
            ),
          ),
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
      cover(block(cap, top, CAP, stone?.cap ?? TRIM, 0), "plain", SATIN),
    ]
  })
}

/** What is seen of the sides of walls that face into the room. */
export const wallFaceShapes = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
) => wallFaces(room, config, walls).flatMap(faceShapes).reverse()

/** Those in front come first, so that little is drawn and then hidden. */
export const wallShapes = (
  room: RoomMap,
  config: Config,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
  others: readonly DrawnWall[] = walls,
) => [
  ...wallFaceShapes(room, config, walls),
  ...wallBodies(room, config, walls, others),
]
