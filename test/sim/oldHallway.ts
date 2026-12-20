import { innWorld } from "@/src/sim/rooms"
import { box, buildWorld, type Door, type World } from "@/src/sim/world"
import { CONFIG } from "@/src/sim/config"

/*
 * The inn before it had a lobby: guests wait in the hallway, where the key rack
 * and the manager's door are too. The old game has no other, so the rules are
 * compared with it here. This goes when the old game does (5.1).
 */

const bare = buildWorld({
  rooms: {
    hallway: {
      width: 34,
      height: 18,
      walls: [
        box(1, 3, 24, 3), // back wall
        box(0, 6, 1, 4), // left wall
        box(25, 6, 1, 4), // right wall
        box(1, 10, 24, 1), // front wall
      ],
      furniture: [
        { ...box(7, 6, 1, 1), kind: "cabinet" },
        { ...box(15, 6, 1, 1), kind: "desk" },
        { ...box(23, 6, 1, 1), kind: "cabinet" },
      ],
      floors: [{ ...box(1, 6, 24, 4), kind: "hallway" }],
      ...{ windows: [], lamps: [], doors: [], fixtures: [], litter: [] },
      markers: {
        "room-1-door": { x: 4, y: 8 },
        "room-2-door": { x: 12, y: 8 },
        desk: { x: 17, y: 8 },
        "manager-room-door": { x: 20, y: 8 },
      },
    },
  },
  playerStarts: [{ map: "hallway", marker: "desk" }],
  desk: { map: "hallway", marker: "desk" },
  guestRooms: {},
})

const tiles = (count: number) => count * CONFIG.unitsPerTile

/** Two tiles wide in the back wall, from so many on. */
const doorAt = (x: number, map: string): Door => ({
  ...box(tiles(x), tiles(6), tiles(2), tiles(1)),
  to: { map, marker: "entrance" },
})

const { hallway } = bare.maps
const { "room-1": bedroom, "room-2": messyRoom } = innWorld.maps
const manager = innWorld.maps["manager-room"]
const { "room-1": one, "room-2": two } = innWorld.guestRooms

const roomWith = (room: typeof one, door: string, hook: number) => ({
  ...room,
  hallwayEntrance: { map: "hallway", ...hallway.markers[door] },
  keySlot: {
    ...room.keySlot,
    ...{ map: "hallway", x: tiles(hook), y: tiles(5.5) },
  },
})

export const innBefore: World = {
  maps: {
    ...{ "room-1": bedroom, "room-2": messyRoom },
    hallway: {
      ...hallway,
      doors: [
        doorAt(3, "room-1"),
        doorAt(11, "room-2"),
        doorAt(19, "manager-room"),
      ],
    },
    "manager-room": {
      ...manager,
      doors: manager.doors.map((door) => ({
        ...door,
        to: { map: "hallway", marker: "manager-room-door" },
      })),
    },
  },
  playerStarts: innWorld.playerStarts,
  desk: bare.desk,
  guestRooms: {
    "room-1": roomWith(one, "room-1-door", 17),
    "room-2": roomWith(two, "room-2-door", 18.25),
  },
}
