import type { BufferGeometry } from "three"
import {
  doorwayFrame,
  frameShapes,
  frontGlass,
  leafShapes,
  openingShape,
  type KnobSide,
  type LeafKind,
} from "./doors"
import { WALL_THICKNESS } from "./view"
import { DOOR, type DoorPlace } from "./walls"

/*
 * The doors of a room as they are drawn: in walls that one sees from the front, and in low
 * ones, which one sees from behind.
 */

/** How far past a low wall the middle of a door in it is, clear of its frame. */
const PAST_FRAME = WALL_THICKNESS + 0.06

/** The doors that only managers use have a porthole, and no guest's has. */
const kindOf = ({ id = "", isFront }: DoorPlace): LeafKind => {
  if (isFront) return "front"
  return /\broom-\d/.test(id) ? "plain" : "porthole"
}

/**
 * A leaf that faces south, shut, with its other side as it looks from there:
 * one sees either, as the door is shut or open.
 */
const twoSided = (
  kind: LeafKind,
  middle: number,
  z: number,
  knobOn: KnobSide,
) => [
  ...leafShapes(kind, middle, z, knobOn),
  ...leafShapes(kind, 0, 0, knobOn === "right" ? "left" : "right").map(
    (shape) => shape.rotateY(Math.PI).translate(middle, 0, z),
  ),
]

/**
 * A doorway in the wall on the right, which one sees from behind. Its door
 * opens to the outside, at its north end, where it hides nothing of the doorway.
 */
const openDoorway = (door: DoorPlace): Drawing => {
  const { wall, middle } = door
  const x = wall + PAST_FRAME
  // Turned to the east, what was to the east is to the north.
  const hinge = { x: -middle + DOOR.width / 2, z: x }
  const shut = twoSided(kindOf(door), -middle, x, "left")
  return {
    ...{ fixed: [], frame: doorwayFrame(door) },
    leaf: {
      shapes: fromHinge(shut, hinge).map((shape) => shape.rotateY(Math.PI / 2)),
      hinge: { x, z: middle - DOOR.width / 2 },
      turn: Math.PI / 2,
    },
  }
}

/**
 * A doorway in the wall at the front, like one on the right. Its door opens to
 * the outside at its west end, where it hides nothing of the doorway.
 */
const frontDoorway = (door: DoorPlace): Drawing => {
  const { wall, middle } = door
  const hinge = { x: middle - DOOR.width / 2, z: wall + PAST_FRAME }
  return {
    fixed: [],
    // That of a doorway on the right, turned: what was to the east is to the south.
    frame: doorwayFrame({ ...door, middle: -middle }).map((shape) =>
      shape.rotateY(-Math.PI / 2),
    ),
    leaf: {
      shapes: fromHinge(
        twoSided(kindOf(door), middle, hinge.z, "right"),
        hinge,
      ),
      ...{ hinge, turn: -Math.PI / 2 },
    },
  }
}

/** The leaf of a door to another room, which turns on its hinge. */
type Leaf = Readonly<{
  /** Shut, from its hinge. */
  shapes: BufferGeometry[]
  hinge: Readonly<{ x: number; z: number }>
  /** How far it turns to stand open, anticlockwise from above. */
  turn: number
  /** What is seen through it while it is open, if not what is behind. */
  opening?: BufferGeometry
  /** Its glass that shows the weather, from its hinge, if it has any. */
  glass?: BufferGeometry[]
}>

/**
 * A door as it is drawn: what stays put, and its leaf if that turns. The frame of
 * one in a low wall is apart, as one sees through it while it hides someone.
 */
export type Drawing = Readonly<{
  fixed: BufferGeometry[]
  frame?: BufferGeometry[]
  leaf?: Leaf
}>

/** The shapes of a leaf from its hinge, and turned by so much. */
const fromHinge = (
  shapes: readonly BufferGeometry[],
  { x, z }: Leaf["hinge"],
  turn = 0,
) => shapes.map((shape) => shape.translate(-x, 0, -z).rotateY(turn))

export const drawDoor = (door: DoorPlace): Drawing => {
  const { facing, middle, wall, isFront } = door
  if (facing === "west") return openDoorway(door)
  if (facing === "north") return frontDoorway(door)
  const { width } = DOOR
  // On the face of its leaf, which turns into the room
  const z = wall + 0.03
  if (facing === "south") {
    const hinge = { x: middle - width / 2, z }
    const shapes = twoSided(kindOf(door), middle, wall, "right")
    return {
      fixed: frameShapes(middle, wall, isFront),
      leaf: {
        shapes: fromHinge(shapes, hinge),
        ...{ hinge, turn: -Math.PI / 2, opening: openingShape(middle, wall) },
        ...(isFront && { glass: fromHinge(frontGlass(middle, wall), hinge) }),
      },
    }
  }
  // Turned to the east, what was to the west is to the south. Its hinge is at
  // the north end, as that of the doorway it meets on the other side is.
  const quarter = (shape: BufferGeometry) => shape.rotateY(Math.PI / 2)
  const hinge = { x: -middle + width / 2, z }
  return {
    fixed: frameShapes(-middle, wall, isFront).map(quarter),
    leaf: {
      shapes: fromHinge(
        twoSided(kindOf(door), -middle, wall, "left"),
        hinge,
      ).map(quarter),
      ...{ hinge: { x: hinge.z, z: -hinge.x }, turn: Math.PI / 2 },
      opening: quarter(openingShape(-middle, wall)),
    },
  }
}
