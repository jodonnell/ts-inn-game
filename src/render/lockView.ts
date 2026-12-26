import { CylinderGeometry } from "three"
import { bathroomDoorOf } from "@/src/sim/lockedIn"
import { MARKS, type Mark } from "@/src/sim/oldKeys"
import type { GameState } from "@/src/sim/state"
import { KEY_BRASS } from "./keys"
import { markShape } from "./oldKeys"
import { cover, join, paint, polished } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"
import { doorPlaces } from "./walls"

/*
 * The lock on the door of a bathroom that a guest can't get out of: a plate with its mark,
 * as large as the one on the key that fits, on the side of the bedroom. All are made at
 * the start, and shown while somebody is behind that door.
 */

const RADIUS = 0.33
/** How high the middle of the plate is, clear of the knob. */
const UP = 1.12
/** How far its back is from the wall, in front of the panels of the leaf. */
const OUT = 0.06

/** The plate with a mark on it, facing east with the middle of its back at the origin. */
const lockShape = (mark: Mark) => {
  const disc = (radius: number, thick: number, color: number) =>
    paint(
      new CylinderGeometry(radius, radius, thick, 28)
        .rotateX(Math.PI / 2)
        .translate(0, 0, thick / 2),
      color,
    )
  return join([
    polished(disc(RADIUS, 0.04, KEY_BRASS)),
    cover(disc(RADIUS - 0.05, 0.05, 0xfff6e0), "plain", 0.7),
    markShape(mark, [0, 0, 0.05], 0.44, 0.05),
  ]).rotateY(Math.PI / 2)
}

export const createLockViews = (stage: Stage, map: string) => {
  const { world, config, roomOf, materialOf, meshOf } = stage
  if (!Object.hasOwn(world.guestRooms, map)) return undefined
  const id = bathroomDoorOf(world, map)?.id
  const door = doorPlaces(world.rooms[map], config).find(
    (each) => each.id === id,
  )
  // On a wall on the left, as all of them are
  if (id === undefined || door?.facing !== "east") return undefined
  const leaf = roomOf(map).leafOf(id)
  const { x, z } = leaf.position
  const shapes = stage.shared("locks", () =>
    MARKS.map((mark) => ({ mark, shape: lockShape(mark) })),
  )
  const locks = shapes.map(({ mark, shape }) => {
    const mesh = meshOf(shape, `lock ${id} ${mark}`, materialOf(map))
    mesh.position.set(door.wall + OUT - x, UP, door.middle - z)
    mesh.visible = false
    leaf.add(mesh)
    return { mark, mesh }
  })
  return ({ lockedIn }: Pick<GameState, "lockedIn">) => {
    for (const { mark, mesh } of locks)
      mesh.visible = lockedIn?.door === id && lockedIn.mark === mark
  }
}
