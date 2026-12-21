import { CONFIG } from "@/src/sim/config"
import type { RoomMap, World } from "@/src/sim/world"
import { isOnShared, type SharedWall } from "./walls"

/*
 * Which rooms are drawn: one's own, and every room that an open door joins to
 * it, whole. A room behind a shut door isn't drawn.
 */

/** One's own room first, then the others in the order of its doors. */
export const roomsInView = (
  { rooms }: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  map: string,
): readonly string[] => [
  map,
  ...rooms[map].doors
    .filter(({ id, doorway }) => doorway && doors[id] === true)
    .map(({ to }) => to.room),
]

/**
 * Every most that can be in view at once: each room with every room beside it.
 * Lights and the like are made for the largest of them.
 */
export const setsInView = (
  world: Pick<World, "rooms">,
): readonly (readonly string[])[] =>
  Object.entries(world.rooms).map(([map, { doors }]) =>
    roomsInView(
      world,
      Object.fromEntries(doors.map(({ id }) => [id, true])),
      map,
    ),
  )

/**
 * A room in parts: what hangs on no wall it shares with another room, and what
 * hangs on each that it does, by the id of its door. Each part is the room with
 * only those things on its walls, and with what stands on its floor in the
 * first. So the part on a wall can go while the room beyond draws that wall.
 */
export const partsByWall = (
  room: RoomMap,
  shared: readonly SharedWall[],
  config = CONFIG,
): Readonly<{ apart: RoomMap; on: Readonly<Record<string, RoomMap>> }> => {
  const onAny = (thing: Parameters<typeof isOnShared>[1]) =>
    isOnShared(
      shared.flatMap(({ areas }) => areas),
      thing,
      config,
    )
  const apart: RoomMap = {
    ...room,
    windows: room.windows.filter((each) => !onAny(each)),
    lamps: room.lamps.filter((each) => !onAny(each)),
    scenery: {
      ...room.scenery,
      hanging: room.scenery.hanging.filter((each) => !onAny(each)),
    },
  }
  const on = Object.fromEntries(
    shared.map(({ id, areas }) => {
      const isOn = (thing: Parameters<typeof isOnShared>[1]) =>
        isOnShared(areas, thing, config)
      const part: RoomMap = {
        ...room,
        windows: room.windows.filter(isOn),
        lamps: room.lamps.filter(isOn),
        furniture: [],
        fixtures: [],
        litter: [],
        frontDoor: undefined,
        scenery: {
          rugs: [],
          standing: [],
          onTop: [],
          hanging: room.scenery.hanging.filter(isOn),
        },
      }
      return [id, part]
    }),
  )
  return { apart, on }
}
