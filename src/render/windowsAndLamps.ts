import {
  CatmullRomCurve3,
  Group,
  PlaneGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import { CONFIG } from "@/src/sim/config"
import type { Lamp, OnWall, RoomMap, Window } from "@/src/sim/world"
import { glowingShapes } from "./ornaments"
import { readyMesh } from "./readyMesh"
import {
  ball,
  block,
  cover,
  facingCamera,
  join,
  paint,
  POLISHED,
  post,
  rod,
  spindle,
} from "./shapes"
import { toSpace, type SpacePoint } from "./space"
import { WALL_HEIGHT } from "./view"

/*
 * The windows and lamps on the walls of a room. Each is built as if on a wall
 * that faces south, around the middle of it on the floor, and then put there.
 */

const FRAME_COLOR = 0x7a4030
const BRASS = 0xe3b552

/** How tall the glass of a window is, in tiles, and the bars across it. */
export const GLASS = { height: 0.75, bar: 0.045 }
const FRAME = 0.09

/** How far up and from the wall the middle of a lamp's bulb is, and its size. */
const LAMPS = {
  wall: { height: 1.4, away: 0.27, size: 1 },
  bedside: { height: 1.16, away: 0.22, size: 0.8 },
  lantern: { height: 1.4, away: 0.27, size: 0.75 },
  // Over everyone's head, and under the top of a tall wall
  street: { height: 1.62, away: 0.3, size: 0.9 },
  // On a cord from the wall, over the middle of a room
  bare: { height: 1.7, away: 3.6, size: 0.8 },
}
/** One that hangs from the ceiling, which isn't drawn, as far from the wall as it says. */
const PENDANT = { height: 1.62, size: 1.3 }

const sizeOf = (lamp: Lamp) =>
  lamp.kind === "pendant" ? { ...PENDANT, away: lamp.out } : LAMPS[lamp.kind]
/** Of the post of a street lamp. */
const IRON = 0x2b2d2c
const BULB = 0.11

export const putOnWall = (shape: BufferGeometry, { facing, ...at }: OnWall) => {
  const { x, z } = toSpace(at)
  if (facing === "east") shape.rotateY(Math.PI / 2)
  return shape.translate(x, 0, z)
}

/** The hole in the wall that a window lets light through. */
export type Opening = Readonly<{
  facing: OnWall["facing"]
  /** Where the wall is: its z if it faces south, its x if it faces east. */
  wall: number
  /** Along the wall, and up it. */
  from: number
  to: number
  bottom: number
  top: number
}>

export const openingOf = ({ facing, width, sill, ...at }: Window): Opening => {
  const { x, z } = toSpace(at)
  const [wall, middle] = facing === "south" ? [z, x] : [x, z]
  const half = width / CONFIG.unitsPerTile / 2
  return {
    ...{ facing, wall, from: middle - half, to: middle + half },
    ...{ bottom: sill, top: sill + GLASS.height },
  }
}

const frameShape = ({ width, sill, ...at }: Window) => {
  const wide = width / CONFIG.unitsPerTile
  const { height, bar } = GLASS
  const part = (
    x: number,
    across: number,
    bottom: number,
    tall: number,
    depth: number,
  ) =>
    block(
      { x: x - across / 2, z: 0, width: across, depth },
      bottom,
      tall,
      FRAME_COLOR,
      0.015,
    )
  const side = wide / 2 + FRAME / 2
  const frame = join([
    part(-side, FRAME, sill, height, 0.06),
    part(side, FRAME, sill, height, 0.06),
    part(0, wide + 2 * FRAME, sill + height, FRAME, 0.07),
    part(0, wide + 2 * FRAME + 0.1, sill - FRAME, FRAME, 0.1),
    part(0, bar, sill, height, 0.04),
    part(0, wide, sill + height / 2 - bar / 2, bar, 0.04),
  ])
  return putOnWall(cover(frame, "plain", 0.5), at)
}

/** Its texture coordinates go from 0 to 1 over the whole window. */
const glassShape = ({ width, sill, ...at }: Window) =>
  putOnWall(
    new PlaneGeometry(width / CONFIG.unitsPerTile, GLASS.height).translate(
      0,
      sill + GLASS.height / 2,
      0.012,
    ),
    at,
  )

/**
 * A cage under a pointed roof, which hangs from a bracket, or stands on a post
 * of iron in the street.
 */
const lanternShape = (at: OnWall, kind: "lantern" | "street" = "lantern") => {
  const { height, away } = LAMPS[kind]
  const middle = { x: 0, z: away }
  const up = (by: number) => height + by
  const [out, floor, roof] = [0.115, up(-0.15), up(0.12)]
  const bar = (x: number, z: number) =>
    post(
      { x, z: away + z },
      ...([0.013, 0.013, floor, roof - floor, BRASS] as const),
    )
  const holder =
    kind === "street"
      ? [
          post(middle, 0.06, 0.035, 0, floor - 0.05, IRON),
          post(middle, 0.085, 0.085, 0, 0.12, IRON),
        ]
      : [
          post({ x: 0, z: 0 }, 0.07, 0.07, 0, 0.035, BRASS)
            .rotateX(Math.PI / 2)
            .translate(0, up(0.2), 0),
          rod(
            [
              [0, up(0.2), 0],
              [0, up(0.34), away * 0.4],
              [0, up(0.36), away * 0.8],
              [0, up(0.25), away],
            ],
            ...([0.018, BRASS, 10] as const),
          ),
        ]
  const lantern = join([
    ...holder,
    spindle(
      middle,
      [
        [0.15, roof - 0.005],
        [0.155, roof + 0.012],
        [0.06, roof + 0.09],
        [0.03, roof + 0.1],
        [0.02, roof + 0.14],
        [0, roof + 0.15],
      ],
      ...([BRASS, 8] as const),
    ),
    spindle(
      middle,
      [
        [0, floor - 0.06],
        [0.025, floor - 0.045],
        [0.04, floor - 0.025],
        [0.13, floor - 0.005],
        [0.125, floor + 0.012],
        [0, floor + 0.012],
      ],
      ...([BRASS, 8] as const),
    ),
    // None is between the light and the camera.
    ...[bar(out, 0), bar(-out, 0), bar(0, out), bar(0, -out)],
  ])
  return putOnWall(cover(lantern, "plain", POLISHED), at)
}

/** A cord that sags from the top of the wall, and a socket at the end of it. */
const cordShape = (at: OnWall) => {
  const { height, away } = LAMPS.bare
  const cord = rod(
    [
      [0, WALL_HEIGHT - 0.08, 0],
      [0, height + 0.22, away * 0.35],
      [0, height + 0.24, away * 0.75],
      [0, height + 0.22, away],
      [0, height + 0.12, away],
    ],
    ...([0.014, IRON, 16] as const),
  )
  const socket = post(
    { x: 0, z: away },
    ...([0.045, 0.035, height + 0.06, 0.11, IRON] as const),
  )
  return putOnWall(cover(join([cord, socket]), "plain", 0.5), at)
}

/** A cap of brass over its globe, on a cord that goes up out of sight. */
const pendantShape = (at: OnWall, away: number) => {
  const middle = { x: 0, z: away }
  const { height } = PENDANT
  return putOnWall(
    join([
      cover(
        post(middle, ...([0.012, 0.012, height + 0.18, 0.75, IRON] as const)),
        ...(["plain", 0.3] as const),
      ),
      cover(
        spindle(
          middle,
          [
            [0.09, height + 0.08],
            [0.075, height + 0.12],
            [0.03, height + 0.15],
            [0.025, height + 0.2],
            [0, height + 0.2],
          ],
          ...([BRASS, 16] as const),
        ),
        ...(["plain", POLISHED] as const),
      ),
    ]),
    at,
  )
}

/**
 * A stepped brass plate, with a swan's neck that holds a shade by its collar,
 * and a curl under it.
 */
const armShape = (lamp: Lamp) => {
  if (lamp.kind === "pendant") return pendantShape(lamp, lamp.out)
  const { kind, ...at } = lamp
  if (kind === "lantern" || kind === "street") return lanternShape(at, kind)
  if (kind === "bare") return cordShape(at)
  const { height, away, size } = LAMPS[kind]
  const middle = { x: 0, z: away }
  const up = (by: number) => height + by * size
  const bend = new CatmullRomCurve3([
    new Vector3(0, up(0.1), 0.02),
    new Vector3(0, up(0.24), away * 0.25),
    new Vector3(0, up(0.31), away * 0.7),
    new Vector3(0, up(0.15), away),
  ])
  const arm = join([
    spindle(
      { x: 0, z: 0 },
      (
        [
          [0.088, 0],
          [0.092, 0.012],
          [0.07, 0.02],
          [0.066, 0.034],
          [0.036, 0.042],
          [0, 0.06],
        ] as const
      ).map(([out, thick]) => [out * size, thick]),
      ...([BRASS, 16] as const),
    )
      // It is taller than it is wide
      .scale(1, 1, 1.35)
      .rotateX(Math.PI / 2)
      .translate(0, up(0.1), 0),
    paint(new TubeGeometry(bend, 12, 0.02 * size, 6), BRASS),
    rod(
      [
        [0, up(0.05), 0.02],
        [0, up(0.0), away * 0.3],
        [0, up(0.07), away * 0.5],
        [0, up(0.12), away * 0.36],
        [0, up(0.08), away * 0.28],
      ],
      ...([0.012 * size, BRASS, 10] as const),
    ),
    spindle(
      middle,
      (
        [
          [0.062, 0.07],
          [0.066, 0.085],
          [0.044, 0.1],
          [0.05, 0.12],
          [0.03, 0.15],
          [0.022, 0.18],
          [0, 0.185],
        ] as const
      ).map(([out, rise]) => [out * size, up(rise)]),
      ...([BRASS, 12] as const),
    ),
  ])
  return putOnWall(cover(arm, "plain", POLISHED), at)
}

/** How big the globe of glass round a bulb is, and how far under its cap. */
const GLOBE = { radius: 0.125, down: 0.03 }

const globeShape = (spot: { x: number; z: number }, y: number, size: number) =>
  spindle(
    spot,
    Array.from({ length: 9 }, (_, i) => {
      const turn = (Math.PI * i) / 8 - Math.PI / 2
      return [
        GLOBE.radius * size * Math.cos(turn),
        y + size * (GLOBE.radius * Math.sin(turn) - GLOBE.down),
      ] as const
    }),
    ...([0xffffff, 18] as const),
  )

const bulbShape = (lamp: Lamp) => {
  const { kind, ...at } = lamp
  const { height, away, size } = sizeOf(lamp)
  const middle = { x: 0, z: away }
  const isCaged = ["lantern", "street", "bare"].includes(kind)
  return putOnWall(
    isCaged
      ? ball(middle, height, BULB * size, 0xffffff)
      : globeShape(middle, height, size),
    at,
  )
}

/** Where each lamp's light comes from: its bulb. */
export const lampSpots = ({ lamps }: RoomMap): SpacePoint[] =>
  lamps.map((lamp) => {
    const { facing, ...at } = lamp
    const { height, away } = sizeOf(lamp)
    const { x, z } = toSpace(at)
    return facing === "south"
      ? { x, y: height, z: z + away }
      : { x: x + away, y: height, z }
  })

export type WallMaterials = Readonly<{
  /** For what is lit like the rest of the room. */
  solid: Material
  /** For the glass of windows, and for bulbs: both shine by themselves. */
  pane: Material
  shade: Material
}>

export const buildWallThings = (
  room: RoomMap,
  { solid, pane, shade }: WallMaterials,
): Group => {
  const { windows, lamps } = room
  const group = new Group()
  const add = (name: string, shapes: BufferGeometry[], material: Material) => {
    if (shapes.length === 0) return
    const shape = facingCamera(join(shapes))
    const receives = material === solid
    group.add(readyMesh(shape, material, name, { receives }))
  }
  add("windows", windows.map(frameShape), solid)
  add("panes", windows.map(glassShape), pane)
  add("lamps", lamps.map(armShape), solid)
  add("shades", [...lamps.map(bulbShape), ...glowingShapes(room)], shade)
  return group
}
