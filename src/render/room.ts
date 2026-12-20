import { Group, Mesh, type BufferGeometry, type Material } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Floor, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, overlap } from "./areas"
import { FURNITURE } from "./furniture"
import { hangingShapes } from "./hangings"
import { ornamentShapes } from "./ornaments"
import { MOULDING, TRIM, wallShapes } from "./panelling"
import type { Pattern } from "./patterns"
import { rugsOf } from "./rugs"
import {
  ball,
  block,
  cover,
  facingCamera,
  join,
  POLISHED,
  raised,
  rod,
  type Area,
} from "./shapes"
import { WALL_THICKNESS } from "./view"
import { DOOR, doorPlaces, frontPanes, type DoorPlace } from "./walls"

/*
 * Everything in a room that never changes, in plain shapes.
 */

const DOOR_COLOR = 0x7a4634
const BRASS = 0xf2c14e

/** What each kind of floor is laid with, in its colour. */
const FLOORS: Readonly<
  Record<Floor["kind"], Readonly<{ pattern: Pattern; color: number }>>
> = {
  hallway: { pattern: "boards", color: 0xc9763f },
  bedroom: { pattern: "parquet", color: 0xd89b5c },
  bathroom: { pattern: "tiles", color: 0xf4f7f6 },
  manager: { pattern: "boards", color: 0xb0673d },
  lobby: { pattern: "parquet", color: 0xc98a50 },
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
  const atDoors = doorPlaces(room, config).map(
    ({ facing, wall, middle }): Area => {
      const start = middle - DOOR.width / 2
      if (facing === "south") {
        return { x: start, z: wall - 0.05, width: DOOR.width, depth: 0.2 }
      }
      // All the way through an open one
      if (facing === "north") {
        const depth = 0.15 + WALL_THICKNESS
        return { x: start, z: wall - 0.15, width: DOOR.width, depth }
      }
      const isOpen = facing === "west"
      return {
        ...{ z: start, depth: DOOR.width },
        x: wall - (isOpen ? 0.15 : 0.05),
        // All the way through an open one
        width: isOpen ? 0.15 + WALL_THICKNESS : 0.2,
      }
    },
  )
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
  return [...atDoors, ...between].map((area) => {
    const sill = block(area, -0.05, 0.05 + SILL.height, SILL.color, 0)
    return cover(sill, "wood", 0.8, area.depth > area.width)
  })
}

const wooden = (shape: BufferGeometry) => cover(shape, "wood", 0.6, true)
const painted = (shape: BufferGeometry) => cover(shape, "plain", 0.5)

/** The frame of a door in a wall that faces south, around this spot of it. */
const frameShapes = (middle: number, z: number) => {
  const { width, height, frame } = DOOR
  const x = middle - width / 2
  const at = (from: number, size: number, depth: number): Area => ({
    ...{ x: x + from, z, width: size, depth },
  })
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
        // Up to the moulding, or the wall between would be a line of dots
        ...([height + frame, MOULDING - height - frame, TRIM, 0] as const),
      ),
    ),
  ]
}

/** A door in it, with four panels and its knob on the right. */
const innerDoor = (middle: number, z: number) => {
  const { width, height } = DOOR
  const x = middle - width / 2
  const panel = (from: number, bottom: number, tall: number) =>
    wooden(
      raised(
        { x: x + from, z, width: 0.43, depth: 0.055 },
        ...([bottom, tall, 0xa5583a, "south", 0.05] as const),
      ),
    )
  const knob = x + width - 0.1
  return [
    wooden(block({ x, z, width, depth: 0.03 }, 0, height, DOOR_COLOR, 0)),
    ...[0.16, 0.71].flatMap((from) => [
      panel(from, 0.18, 0.5),
      panel(from, 0.83, 0.68),
    ]),
    ...[
      block(
        { x: knob - 0.045, z, width: 0.09, depth: 0.04 },
        ...([0.7, 0.26, BRASS, 0] as const),
      ),
      ball({ x: knob, z: z + 0.11 }, 0.86, 0.065, BRASS),
    ].map((shape) => cover(shape, "plain", POLISHED)),
  ]
}

const FRONT_DOOR = { wood: 0x24504a, panel: 0x2f6a60, glass: 0x8fb4c6 }

/** Two leaves that meet in the middle, each with a pane over its panel. */
const frontDoor = (middle: number, z: number) => {
  const { width, height } = DOOR
  const leaf = width / 2
  return frontPanes({ middle }).flatMap((pane, i) => {
    const x = middle + (i - 1) * leaf + 0.008
    const wide = leaf - 0.016
    const inner = { x: pane.from, z, width: pane.to - pane.from }
    const { bottom } = pane
    const tall = pane.top - bottom
    const bar = (at: number) =>
      wooden(
        block(
          { ...inner, depth: 0.05 },
          ...([at, 0.035, FRONT_DOOR.wood, 0] as const),
        ),
      )
    const handle = { x: middle + (i ? 0.06 : -0.06), z: z + 0.042 }
    return [
      wooden(
        block(
          { x, z, width: wide, depth: 0.03 },
          ...([0, height, FRONT_DOOR.wood, 0] as const),
        ),
      ),
      wooden(
        raised(
          { ...inner, depth: 0.055 },
          ...([0.18, 0.42, FRONT_DOOR.panel, "south", 0.05] as const),
        ),
      ),
      cover(
        block(
          { ...inner, depth: pane.out },
          ...([bottom, tall, FRONT_DOOR.glass, 0] as const),
        ),
        ...(["plain", 2] as const),
      ),
      ...[bottom + tall / 3, bottom + (2 * tall) / 3].map(bar),
      cover(
        rod(
          [
            [handle.x, 0.62, handle.z],
            [handle.x, 0.92, handle.z],
          ],
          ...([0.022, BRASS, 1] as const),
        ),
        ...(["plain", POLISHED] as const),
      ),
    ]
  })
}

/**
 * How tall the posts and the door are of a doorway in a low wall: no taller, or
 * a post would hide the key of someone before it.
 */
const CUT = { post: 0.96, door: 0.9 }

/** The posts to both sides of a doorway in the wall on the right. */
const doorwayPosts = ({ wall: x, middle }: DoorPlace) => {
  const { width, frame } = DOOR
  const north = middle - width / 2
  const post = (z: number) => [
    painted(
      block(
        { x: x - 0.03, z, width: WALL_THICKNESS + 0.06, depth: frame },
        ...([-0.1, 0.1 + CUT.post, TRIM, 0] as const),
      ),
    ),
    painted(
      block(
        {
          ...{ x: x - 0.06, z: z - 0.03 },
          ...{ width: WALL_THICKNESS + 0.12, depth: frame + 0.06 },
        },
        ...([CUT.post, 0.06, TRIM, 0.015] as const),
      ),
    ),
  ]
  return [...post(north - frame), ...post(north + width)]
}

/** How thick an open door is, and the panels on the side of it that is seen. */
const LEAF = { thick: 0.05, panel: 0.025, panels: [0.16, 0.71] }

/**
 * A doorway in the wall on the right, which one sees from behind. It is cut as
 * that wall is, but not as low, with its door open to the outside.
 */
const openDoorway = (door: DoorPlace) => {
  const { width } = DOOR
  const north = door.middle - width / 2
  const leaf = { x: door.wall + WALL_THICKNESS + 0.03, z: north }
  const face = leaf.z + LEAF.thick
  const knob = { x: leaf.x + width - 0.1, z: face + 0.07 }
  return [
    ...doorwayPosts(door),
    wooden(
      block(
        { ...leaf, width, depth: LEAF.thick },
        0.01,
        CUT.door,
        DOOR_COLOR,
        0,
      ),
    ),
    ...LEAF.panels.map((from) =>
      wooden(
        raised(
          { x: leaf.x + from, z: face, width: 0.43, depth: LEAF.panel },
          ...([0.16, 0.44, 0xa5583a, "south", 0.05] as const),
        ),
      ),
    ),
    cover(ball(knob, 0.74, 0.065, BRASS), "plain", POLISHED),
  ]
}

/**
 * A doorway in the wall at the front, cut like one on the right. Its door is
 * open to the outside at its west end, where it hides nothing of the doorway.
 */
const frontDoorway = (door: DoorPlace) => {
  const { width } = DOOR
  const west = door.middle - width / 2
  const leaf = { x: west, z: door.wall + WALL_THICKNESS + 0.03 }
  const face = leaf.x + LEAF.thick
  const knob = { x: face + 0.07, z: leaf.z + width - 0.1 }
  // Those of a doorway on the right, turned: what was to the east is to the south.
  const posts = doorwayPosts({ ...door, middle: -door.middle }).map((shape) =>
    shape.rotateY(-Math.PI / 2),
  )
  return [
    ...posts,
    wooden(
      block(
        { ...leaf, width: LEAF.thick, depth: width },
        0.01,
        CUT.door,
        DOOR_COLOR,
        0,
      ),
    ),
    ...LEAF.panels.map((from) =>
      wooden(
        raised(
          { x: face, z: leaf.z + from, width: LEAF.panel, depth: 0.43 },
          ...([0.16, 0.44, 0xa5583a, "east", 0.05] as const),
        ),
      ),
    ),
    cover(ball(knob, 0.74, 0.065, BRASS), "plain", POLISHED),
  ]
}

const doorShapes = (door: DoorPlace) => {
  const { facing, middle, wall, isFront } = door
  if (facing === "west") return openDoorway(door)
  if (facing === "north") return frontDoorway(door)
  const shut = (at: number) => [
    ...frameShapes(at, wall),
    ...(isFront ? frontDoor : innerDoor)(at, wall),
  ]
  if (facing === "south") return shut(middle)
  // Turned to the east, what was to the west is to the south.
  return shut(-middle).map((shape) => shape.rotateY(Math.PI / 2))
}

/** What lies or hangs so flat that its shadow would hardly be seen. */
const SHADOWLESS = ["floor", "rugs", "hangings"]

/** A room as it stands at any time, in meshes named for what they show. */
export const buildRoom = (
  room: RoomMap,
  material: Material,
  config = CONFIG,
): Group => {
  const { scenery } = room
  // What is in front comes first, so that little is drawn and then hidden.
  const parts = {
    furniture: [...room.furniture, ...scenery.standing].flatMap((piece) =>
      FURNITURE[piece.kind](areaOf(piece, config)),
    ),
    ornaments: ornamentShapes(room),
    hangings: hangingShapes(room),
    doors: doorPlaces(room, config).flatMap(doorShapes),
    walls: wallShapes(room, config),
    rugs: rugsOf(
      scenery.rugs.map((rug) => ({
        ...{ kind: rug.kind, area: areaOf(rug, config) },
      })),
    ),
    floor: [
      ...room.floors.map((floor) => floorShape(floor, config)),
      ...sillShapes(room, config),
    ],
  }
  const group = new Group()
  for (const [name, shapes] of Object.entries(parts)) {
    if (shapes.length === 0) continue
    const isFlat = SHADOWLESS.includes(name)
    const shape = join(shapes)
    const mesh = new Mesh(isFlat ? facingCamera(shape) : shape, material)
    mesh.name = name
    mesh.castShadow = !isFlat
    mesh.receiveShadow = true
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
