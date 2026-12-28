import type { BufferGeometry } from "three"
import {
  barDoorOf,
  doorOf,
  kitchenDoorOf,
  passageDoorOf,
} from "@/src/sim/doors"
import type { WhenBought } from "@/src/sim/kitchen"
import { isClosed } from "@/src/sim/openRooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { BOARDS, nailedBoard } from "./barePatches"
import { join } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"
import { boardsLeft } from "./projectParts"
import { DOOR, doorPlaces } from "./walls"

/*
 * The boards that are nailed across the door of a closed guest room, or of the kitchen and the
 * passage to it until that is bought, from one side of its frame to the other. All are made at the start, and
 * shown while their room is closed.
 */

/** Newer than the boards on the walls, and light, to be seen on a dark door at night too. */
export const FRESH = 0xc9a270

/**
 * How high the middle of each is, and how far it is turned: one low, one high, and one
 * aslant over both. They are clear of the knob, and of the number over it.
 */
const ACROSS = [
  { up: 0.36, tilt: -0.1, color: FRESH },
  { up: 0.95, tilt: 0.12, color: FRESH },
  { up: 0.62, tilt: -0.42, color: BOARDS[0] },
] as const

/** How much wider than its opening a door is with its frame, a little short of the edge. */
const WIDTH = DOOR.width + 2 * DOOR.frame - 0.06

/** All of them, before a door with its middle here, of which this is the front. */
const boardsShape = (middle: number, front: number) =>
  join(
    ACROSS.flatMap(({ up, tilt, color }, i) =>
      nailedBoard(WIDTH, 0.024 * i, color, 0.19).map((shape) =>
        shape.rotateZ(tilt).translate(middle, up, front),
      ),
    ),
  )

/** How far a door in a wall at the back stands out from it, with its frame. */
const BACK_DOOR = 0.145
/** How far one in a low wall does, from the middle of its leaf to the front of that. */
const LOW_DOOR = 0.07

/** How many corners are drawn of it. */
const countOf = (shape: BufferGeometry) =>
  (shape.getIndex() ?? shape.getAttribute("position")).count

/** Each room that can be closed whose door is seen from this one, with where that is. */
export const frontsOfDoors = (
  { world, config }: Pick<Stage, "world" | "config">,
  map: string,
) => {
  const toBuy = [
    [world.passage, passageDoorOf(world)] as const,
    [world.kitchen, kitchenDoorOf(world)] as const,
    [world.bar, barDoorOf(world)] as const,
  ]
  /** Each room that can be closed, with its door and the room that this is seen from. */
  const closable = [
    ...Object.entries(world.guestRooms).map(([room, { hallwayEntrance }]) => ({
      ...{ room, id: doorOf(world, room)?.id },
      map: roomAt(world, hallwayEntrance),
    })),
    ...toBuy.flatMap(([room, door]) =>
      room !== undefined && door
        ? [{ room, id: door.id, map: door.to.room }]
        : [],
    ),
  ]
  return closable
    .filter((each) => each.map === map)
    .flatMap(({ room, id }) => {
      const door = doorPlaces(world.rooms[map], config).find(
        (each) => each.id === id,
      )
      if (id === undefined || !door) return []
      const { middle, wall, facing } = door
      return [{ room, id, middle, wall, facing }]
    })
}

/** Has the doors of closed rooms boarded up, as they are seen from outside. */
export const createDoorBoardViews = (stage: Stage, map: string) => {
  const { config, roomOf, materialOf, meshOf } = stage
  const boards = frontsOfDoors(stage, map).map(({ room, id, middle, wall }) => {
    const { standingDoors, sideOf } = roomOf(map)
    // On the frame of a low one, as one sees through both together
    const low = standingDoors.find((each) => each.id === id)
    const front = low ? low.pivot.position.z + LOW_DOOR : wall + BACK_DOOR
    const mesh = meshOf(
      ...([
        boardsShape(middle, front),
        `planks ${id}`,
        materialOf(map),
      ] as const),
    )
    mesh.visible = false
    ;(low?.frame ?? sideOf(id)).add(mesh)
    return { room, mesh, all: countOf(mesh.geometry) }
  })
  return (state: Pick<GameState, "closedRooms" | "projects"> & WhenBought) => {
    for (const { room, mesh, all } of boards) {
      // While somebody takes them off, those that come last are gone first.
      const left = boardsLeft(state, room, ACROSS.length, config)
      mesh.visible = left > 0 && isClosed(stage.world, state, room, config)
      mesh.geometry.setDrawRange(0, (all * left) / ACROSS.length)
    }
  }
}
