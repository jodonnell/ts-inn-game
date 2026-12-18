import { Group, Mesh, type BufferGeometry, type Material } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Floor, Furniture, Rect, RoomMap } from "@/src/sim/world"
import { HIDDEN_PER_HEIGHT } from "./camera"
import { ball, block, join, post, type Area } from "./shapes"
import { WALL_HEIGHT, WALL_THICKNESS } from "./view"

/*
 * Everything in a room that never changes, in plain shapes.
 */

/** How tall the walls are that would otherwise hide the floor behind them. */
const LOW_WALL_HEIGHT = 0.5

const DOOR = { width: 1.3, height: 1.65, frame: 0.14 }

/** For each kind of floor: two tints for its boards or tiles, and its walls. */
const COLORS: Readonly<
  Record<Floor["kind"], Readonly<{ floor: [number, number]; wall: number }>>
> = {
  hallway: { floor: [0xd9a873, 0xd2a06b], wall: 0xc9867c },
  bedroom: { floor: [0xcf9f74, 0xc8976c], wall: 0x8fb3cc },
  bathroom: { floor: [0xe6ecec, 0xc9dbe2], wall: 0xece4d6 },
}
const DOOR_COLOR = 0x7a4634
const DOOR_FRAME_COLOR = 0xf1dfc4
const BRASS = 0xf2c14e
const WOOD = 0x9a6244
const DARK_WOOD = 0x6f4433
const CHINA = 0xfaf6ee
const CLAY = 0xe3b995
const LEAVES = 0x5f9e5b

/** What a rectangle of the map covers, in tiles. */
export const areaOf = (rect: Rect, { unitsPerTile }: Config): Area => ({
  x: rect.x / unitsPerTile,
  z: rect.y / unitsPerTile,
  width: rect.width / unitsPerTile,
  depth: rect.height / unitsPerTile,
})

const middleOf = ({ x, z, width, depth }: Area) => ({
  x: x + width / 2,
  z: z + depth / 2,
})

/** The area without this much of it along its edges. */
const inset = ({ x, z, width, depth }: Area, by: number): Area => ({
  x: x + by,
  z: z + by,
  width: width - 2 * by,
  depth: depth - 2 * by,
})

/**
 * Whether a wall of full height would hide some of a floor. What it hides is
 * the floor it would cover if it slid away from the camera, to the north-west.
 */
const wouldHide = (wall: Area, floor: Area) => {
  // It is over the floor while it has slid further than `from` but not `to`.
  const from = Math.max(
    0,
    wall.x - floor.x - floor.width,
    wall.z - floor.z - floor.depth,
  )
  const to = Math.min(
    WALL_HEIGHT * HIDDEN_PER_HEIGHT,
    wall.x + wall.width - floor.x,
    wall.z + wall.depth - floor.z,
  )
  return from < to
}

/** The area from one corner to the other. */
const between = (
  west: number,
  north: number,
  east: number,
  south: number,
): Area => ({ x: west, z: north, width: east - west, depth: south - north })

/** What two areas share, if anything. */
const overlap = (one: Area, other: Area): Area | null => {
  const shared = between(
    Math.max(one.x, other.x),
    Math.max(one.z, other.z),
    Math.min(one.x + one.width, other.x + other.width),
    Math.min(one.z + one.depth, other.z + other.depth),
  )
  return shared.width > 0 && shared.depth > 0 ? shared : null
}

/**
 * The part of each wall that is drawn, if any: the map has walls as thick as it
 * likes, but only the edge around the floors matters. No two overlap, as faces
 * at the same spot would flicker.
 */
const drawnParts = (walls: readonly Area[], floors: readonly Area[]) => {
  const edges = floors.map((floor) => inset(floor, -WALL_THICKNESS))
  const alongFloors = (wall: Area) => {
    const beside = edges.flatMap((edge) => overlap(wall, edge) ?? [])
    return beside.length > 0 ? around(beside) : null
  }
  const parts = walls.map(alongFloors)
  // Then longer at both ends, to fill the corners: the thickest wall there does.
  // Not where another wall or a doorway already is.
  const thickness = (index: number) => {
    const part = parts[index]
    return part ? Math.min(part.width, part.depth) : 0
  }
  const thickestFirst = [...walls.keys()].sort(
    (a, b) => thickness(b) - thickness(a),
  )
  thickestFirst.forEach((index) => {
    const isLong = walls[index].width >= walls[index].depth
    for (const by of [-WALL_THICKNESS, WALL_THICKNESS]) {
      const part = parts[index]
      if (!part) return
      const moved = isLong
        ? { ...part, x: part.x + by }
        : { ...part, z: part.z + by }
      const isFree = [...floors, ...parts].every(
        (other) => !other || other === part || !overlap(moved, other),
      )
      if (isFree) parts[index] = alongFloors(around([part, moved]))
    }
  })
  return parts
}

/** The smallest area with all of these in it. */
const around = (areas: readonly Area[]): Area =>
  between(
    Math.min(...areas.map(({ x }) => x)),
    Math.min(...areas.map(({ z }) => z)),
    Math.max(...areas.map(({ x, width }) => x + width)),
    Math.max(...areas.map(({ z, depth }) => z + depth)),
  )

/** Boards that run east, or square tiles in a bathroom. */
const floorShapes = (floor: Floor, config: Config) => {
  const area = areaOf(floor, config)
  const size = 0.5
  const length = floor.kind === "bathroom" ? size : area.width
  const shapes: BufferGeometry[] = []
  for (let row = 0; row * size < area.depth; row += 1) {
    for (let column = 0; column * length < area.width; column += 1) {
      const piece = {
        x: area.x + column * length,
        z: area.z + row * size,
        width: length,
        depth: size,
      }
      const color = COLORS[floor.kind].floor[(row + column) % 2]
      shapes.push(block(piece, -0.1, 0.1, color, 0))
    }
  }
  return shapes
}

/** The walls of a room as they are drawn, with how tall they stand. */
export const drawnWalls = ({ walls, floors }: RoomMap, config = CONFIG) => {
  const areas = floors.map((floor) => areaOf(floor, config))
  const parts = drawnParts(
    walls.map((wall) => areaOf(wall, config)),
    areas,
  )
  return parts.flatMap((area) => {
    if (!area) return []
    const isLow = areas.some((floor) => wouldHide(area, floor))
    const beside = areas.findIndex((floor) =>
      overlap(area, inset(floor, -WALL_THICKNESS)),
    )
    return {
      area,
      height: isLow ? LOW_WALL_HEIGHT : WALL_HEIGHT,
      color: COLORS[floors[beside].kind].wall,
    }
  })
}

/** A door in the wall north of where people stand to open it. */
const doorShapes = (zone: Area) => {
  const { width, height, frame } = DOOR
  const x = zone.x + (zone.width - width) / 2
  const at = (from: number, size: number, depth: number): Area => ({
    x: x + from,
    z: zone.z - 0.1,
    width: size,
    depth: 0.1 + depth,
  })
  const panel = (from: number, bottom: number) =>
    block(at(from, 0.43, 0.11), bottom, 0.55, 0x915642)
  return [
    block(
      at(-frame, width + 2 * frame, 0.05),
      0,
      height + frame,
      DOOR_FRAME_COLOR,
    ),
    block(at(0, width, 0.08), 0, height, DOOR_COLOR),
    ...[0.16, 0.71].flatMap((from) => [panel(from, 0.18), panel(from, 0.93)]),
    ball({ x: x + width - 0.1, z: zone.z + 0.14 }, 0.83, 0.07, BRASS),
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
  const parts = {
    floor: room.floors.flatMap((floor) => floorShapes(floor, config)),
    walls: drawnWalls(room, config).map(({ area, height, color }) =>
      block(area, -0.1, 0.1 + height, color),
    ),
    doors: room.doors.flatMap((door) => doorShapes(areaOf(door, config))),
    furniture: room.furniture.flatMap((piece) =>
      FURNITURE[piece.kind](areaOf(piece, config)),
    ),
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
