import { Group, Mesh, type BufferGeometry, type Material } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Floor, Furniture, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, middleOf, overlap } from "./areas"
import { TRIM, wallShapes } from "./panelling"
import type { Pattern } from "./patterns"
import {
  ball,
  block,
  cover,
  join,
  POLISHED,
  post,
  raised,
  type Area,
} from "./shapes"
import { DOOR } from "./walls"

/*
 * Everything in a room that never changes, in plain shapes.
 */

const DOOR_COLOR = 0x7a4634
const BRASS = 0xf2c14e
const WOOD = 0x9a6244
const DARK_WOOD = 0x6f4433
const CHINA = 0xfaf6ee
const CLAY = 0xe3b995
const LEAVES = 0x5f9e5b

/** What each kind of floor is laid with, in its colour. */
const FLOORS: Readonly<
  Record<Floor["kind"], Readonly<{ pattern: Pattern; color: number }>>
> = {
  hallway: { pattern: "boards", color: 0xc9763f },
  bedroom: { pattern: "parquet", color: 0xd89b5c },
  bathroom: { pattern: "tiles", color: 0xf4f7f6 },
}

const floorShape = (floor: Floor, config: Config) => {
  const { pattern, color } = FLOORS[floor.kind]
  return cover(block(areaOf(floor, config), -0.1, 0.1, color, 0), pattern, 1)
}

/** A low sill where a door is, or where one kind of floor meets another. */
const SILL = { height: 0.02, reach: 0.09, color: 0x7a4a2c }

const sillShapes = (room: RoomMap, config: Config) => {
  const floors = room.floors.map((floor) => ({
    kind: floor.kind,
    area: areaOf(floor, config),
  }))
  const atDoors = room.doors.map((door) => {
    const { x, z, width } = areaOf(door, config)
    const left = x + (width - DOOR.width) / 2
    return { x: left, z: z - 0.05, width: DOOR.width, depth: 0.2 }
  })
  const between = floors.flatMap((one, index) =>
    floors.slice(index + 1).flatMap((other) => {
      if (one.kind === other.kind) return []
      const sides = [
        overlap(inset(one.area, -SILL.reach), other.area),
        overlap(inset(other.area, -SILL.reach), one.area),
      ].filter((side) => side !== null)
      return sides.length > 0 ? [around(sides)] : []
    }),
  )
  return [
    ...atDoors.map((area) => ({ area, turned: false })),
    ...between.map((area) => ({ area, turned: area.depth > area.width })),
  ].map(({ area, turned }) => {
    const sill = block(area, -0.05, 0.05 + SILL.height, SILL.color, 0)
    return cover(sill, "wood", 0.8, turned)
  })
}

/** A door in the wall north of where people stand to open it. */
const doorShapes = (zone: Area) => {
  const { width, height, frame } = DOOR
  const x = zone.x + (zone.width - width) / 2
  const at = (from: number, size: number, out: number): Area => ({
    ...{ x: x + from, z: zone.z },
    ...{ width: size, depth: out },
  })
  const wooden = (shape: BufferGeometry) => cover(shape, "wood", 0.6, true)
  const painted = (shape: BufferGeometry) => cover(shape, "plain", 0.5)
  const panel = (from: number, bottom: number, tall: number) =>
    wooden(raised(at(from, 0.43, 0.055), bottom, tall, 0xa5583a, "south", 0.05))
  const knob = x + width - 0.1
  return [
    ...[-frame, width].flatMap((from) => [
      painted(block(at(from, frame, 0.09), 0, height, TRIM, 0)),
      // A taller foot to each post, as deep as the skirting beside it
      painted(block(at(from - 0.01, frame + 0.02, 0.11), 0, 0.2, TRIM, 0)),
    ]),
    painted(block(at(-frame, width + 2 * frame, 0.09), height, frame, TRIM, 0)),
    painted(
      block(
        at(-frame - 0.04, width + 2 * frame + 0.08, 0.14),
        ...([height + frame, 0.05, TRIM, 0] as const),
      ),
    ),
    wooden(block(at(0, width, 0.03), 0, height, DOOR_COLOR, 0)),
    ...[0.16, 0.71].flatMap((from) => [
      panel(from, 0.18, 0.5),
      panel(from, 0.83, 0.68),
    ]),
    ...[
      block(
        { x: knob - 0.045, z: zone.z, width: 0.09, depth: 0.04 },
        ...([0.7, 0.26, BRASS, 0] as const),
      ),
      ball({ x: knob, z: zone.z + 0.11 }, 0.86, 0.065, BRASS),
    ].map((shape) => cover(shape, "plain", POLISHED)),
  ]
}

const plant = (area: Area) => {
  const middle = middleOf(area)
  return [
    post(middle, 0.2, 0.28, 0, 0.35, CLAY),
    ball(middle, 0.62, 0.36, LEAVES),
    ball(middle, 0.92, 0.25, 0x74b06c),
  ]
}

const vase = (area: Area) => {
  const middle = middleOf(area)
  return [
    ball(middle, 0.32, 0.31, CLAY),
    post(middle, 0.13, 0.19, 0.55, 0.16, CLAY),
  ]
}

const cabinet = (area: Area) => {
  const { x, z, width, depth } = inset(area, 0.08)
  const front = { x: x + 0.08, z: z + depth - 0.02, width: width - 0.16 }
  return [
    block({ x, z, width, depth }, 0, 0.8, WOOD),
    ...[0.12, 0.45].flatMap((bottom) => [
      block({ ...front, depth: 0.05 }, bottom, 0.26, 0xb47753),
      ball(
        { x: x + width / 2, z: z + depth + 0.04 },
        bottom + 0.13,
        0.04,
        BRASS,
      ),
    ]),
  ]
}

const wardrobe = (area: Area) => {
  const { x, z, width, depth } = inset(area, 0.06)
  const half = (width - 0.2) / 2
  const door = { z: z + depth - 0.02, width: half - 0.03, depth: 0.05 }
  return [
    block({ x, z, width, depth }, 0, 1.6, DARK_WOOD),
    block({ ...door, x: x + 0.1 }, 0.14, 1.32, WOOD),
    block({ ...door, x: x + 0.13 + half }, 0.14, 1.32, WOOD),
    ...[-0.09, 0.09].map((by) =>
      ball({ x: x + width / 2 + by, z: z + depth + 0.05 }, 0.8, 0.045, BRASS),
    ),
  ]
}

const toilet = (area: Area) => {
  const { x, z } = middleOf(area)
  return [
    block(
      { x: x - 0.28, z: area.z + 0.02, width: 0.56, depth: 0.24 },
      0.3,
      0.55,
      CHINA,
    ),
    post({ x, z: z + 0.05 }, 0.16, 0.26, 0, 0.36, CHINA),
    post({ x, z: z + 0.05 }, 0.29, 0.29, 0.36, 0.08, CHINA),
  ]
}

const FURNITURE: Readonly<
  Record<Furniture["kind"], (area: Area) => BufferGeometry[]>
> = { cabinet, wardrobe, vase, plant, toilet }

/** A room as it stands at any time, in meshes named for what they show. */
export const buildRoom = (
  room: RoomMap,
  material: Material,
  config = CONFIG,
): Group => {
  // What is in front comes first, so that little is drawn and then hidden.
  const parts = {
    furniture: room.furniture.flatMap((piece) =>
      FURNITURE[piece.kind](areaOf(piece, config)),
    ),
    doors: room.doors.flatMap((door) => doorShapes(areaOf(door, config))),
    walls: wallShapes(room, config),
    floor: [
      ...room.floors.map((floor) => floorShape(floor, config)),
      ...sillShapes(room, config),
    ],
  }
  const group = new Group()
  for (const [name, shapes] of Object.entries(parts)) {
    if (shapes.length === 0) continue
    const mesh = new Mesh(join(shapes), material)
    mesh.name = name
    mesh.castShadow = name !== "floor"
    mesh.receiveShadow = true
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
