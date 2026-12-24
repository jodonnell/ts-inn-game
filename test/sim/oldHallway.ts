import { quietInn as innWorld } from "../quietInn"
import { box, type InnDoor, type RoomMap, type World } from "@/src/sim/world"
import { CONFIG } from "@/src/sim/config"
import { inRoom } from "../places"
import { buildWorld, doorIdOf } from "@/src/sim/buildWorld"

/*
 * The inn before it had a lobby: guests wait in the hallway, where the key rack
 * and the manager's door are too. With so much in reach in one room, it tests
 * the rules more than the inn of today does.
 */

const bare = buildWorld({
  rooms: {
    hallway: {
      // Clear of the inn's rooms that it is put with.
      at: { x: 80, y: 0 },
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
        "room-3-door": { x: 4, y: 8 },
        "room-1-door": { x: 12, y: 8 },
        desk: { x: 17, y: 8 },
        "manager-room-door": { x: 20, y: 8 },
      },
    },
  },
  playerStarts: [{ room: "hallway", marker: "desk" }],
  desk: { room: "hallway", marker: "desk" },
  guestRooms: {},
})

const tiles = (count: number) => count * CONFIG.unitsPerTile
const { hallway } = bare.rooms

/** Two tiles wide in the back wall, from so many on. They lead nowhere near. */
const doorAt = (x: number, room: string): InnDoor => ({
  ...box(hallway.x + tiles(x), hallway.y + tiles(6), tiles(2), tiles(1)),
  to: { room, marker: "entrance" },
  id: doorIdOf("hallway", { to: { room, marker: "entrance" } }),
})

/** A room of the inn, whose doors meet nothing here. */
const apart = (room: RoomMap): RoomMap => ({
  ...room,
  doors: room.doors.map(({ doorway: _, ...door }) => {
    void _
    return door
  }),
})
/** A guest room as it was then, with no door to a bathroom. */
const asThen = (room: RoomMap): RoomMap =>
  apart({
    ...room,
    doors: room.doors.filter(({ to }) => to.room === "hallway"),
  })
const bedroom = asThen(innWorld.rooms["room-3"])
const messyRoom = asThen(innWorld.rooms["room-1"])
const manager = innWorld.rooms["manager-room"]
const { "room-3": mousy, "room-1": two } = innWorld.guestRooms
// Its mouse comes as somebody goes to a room that isn't here.
const { mouse: _mouse, ...one } = mousy
void _mouse

const roomWith = (room: typeof one, door: string, hook: number) => ({
  ...room,
  hallwayEntrance: hallway.markers[door],
  keySlot: {
    ...room.keySlot,
    room: "hallway",
    ...inRoom("hallway", { x: tiles(hook), y: tiles(5.5) }, bare),
  },
})

export const innBefore: World = {
  rooms: {
    ...{ "room-3": bedroom, "room-1": messyRoom },
    hallway: {
      ...hallway,
      doors: [
        doorAt(3, "room-3"),
        doorAt(11, "room-1"),
        doorAt(19, "manager-room"),
      ],
    },
    "manager-room": {
      ...manager,
      doors: apart(manager).doors.map((door) => ({
        ...door,
        to: { room: "hallway", marker: "manager-room-door" },
        id: "hallway/manager-room",
      })),
    },
  },
  playerStarts: innWorld.playerStarts,
  desk: bare.desk,
  seats: [],
  guestRooms: {
    "room-3": roomWith(one, "room-3-door", 17),
    "room-1": roomWith(two, "room-1-door", 18.25),
  },
}
