import hallwayJson from "@/assets/tiled/hallway.tmj?raw"
import roomJson from "@/assets/tiled/room.tmj?raw"
import room1Map from "@/assets/maps/room1.json"
import { findSpawnPoint, type TiledMap } from "@/src/old/maps/tiled"
import type { GuestRoom } from "@/src/old/game/roomState"

export const guestRoomMaps: Record<string, TiledMap> = {
  hallway: JSON.parse(hallwayJson) as TiledMap,
  room: JSON.parse(roomJson) as TiledMap,
  room1: room1Map as TiledMap,
}

type MarkerReference = { mapKey: string; markerId: string }
export type GuestRoomDefinition = {
  id: string
  mapKey: string
  navigation: Record<keyof GuestRoom["navigation"], MarkerReference>
}

export const guestRoomDefinitions: GuestRoomDefinition[] = [
  {
    id: "room-1",
    mapKey: "room",
    navigation: {
      hallwayEntrance: { mapKey: "hallway", markerId: "a" },
      interiorEntrance: { mapKey: "room", markerId: "a" },
      guestDestination: { mapKey: "room", markerId: "guest_destination" },
    },
  },
  {
    id: "room-2",
    mapKey: "room1",
    navigation: {
      hallwayEntrance: { mapKey: "hallway", markerId: "b" },
      interiorEntrance: { mapKey: "room1", markerId: "a" },
      guestDestination: { mapKey: "room1", markerId: "guest_destination" },
    },
  },
]

export const resolveGuestRooms = (
  maps: Record<string, TiledMap>,
  definitions: GuestRoomDefinition[],
): GuestRoom[] =>
  definitions.map((definition) => {
    if (!maps[definition.mapKey]) {
      throw new Error(
        `Room ${definition.id}: unknown map "${definition.mapKey}"`,
      )
    }
    const resolve = (role: keyof GuestRoom["navigation"]) => {
      const { mapKey, markerId } = definition.navigation[role]
      const map = maps[mapKey]
      const point = map && findSpawnPoint(map, markerId)
      if (!point) {
        throw new Error(
          `Room ${definition.id} ${role}: cannot resolve map "${mapKey}" marker "${markerId}"`,
        )
      }
      return point
    }
    return {
      id: definition.id,
      mapKey: definition.mapKey,
      navigation: {
        hallwayEntrance: resolve("hallwayEntrance"),
        interiorEntrance: resolve("interiorEntrance"),
        guestDestination: resolve("guestDestination"),
      },
      occupiedGuestId: null,
      keyHolder: "rack",
    }
  })
