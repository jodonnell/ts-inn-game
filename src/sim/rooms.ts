import { box, buildWorld, type InnPlan, type RoomPlan } from "./world"

/*
 * The rooms of the inn, written by hand in tiles: x goes right and y goes down
 * from a room's top left corner, and box() takes x, y, width, height.
 *
 * Walls, furniture and fixtures all block walking. Each thing is listed once.
 */

const hallway: RoomPlan = {
  width: 34,
  height: 18,
  walls: [
    box(1, 3, 24, 3), // back wall
    box(0, 6, 1, 4), // left wall
    box(25, 6, 1, 4), // right wall
    box(1, 10, 24, 1), // front wall
  ],
  furniture: [
    // To the right of each door
    { ...box(7, 6, 1, 1), kind: "cabinet" },
    { ...box(15, 6, 1, 1), kind: "cabinet" },
    { ...box(23, 6, 1, 1), kind: "cabinet" },
  ],
  floors: [{ ...box(1, 6, 24, 4), kind: "hallway" }],
  markers: {
    "room-1-door": { x: 4, y: 8 },
    "room-2-door": { x: 12, y: 8 },
    desk: { x: 17, y: 8 },
  },
  doors: [
    { ...box(3, 6, 2, 1), to: { map: "room-1", marker: "entrance" } },
    { ...box(11, 6, 2, 1), to: { map: "room-2", marker: "entrance" } },
    // There is no room 3 yet, so this one leads to room 1 too.
    { ...box(19, 6, 2, 1), to: { map: "room-1", marker: "entrance" } },
  ],
  fixtures: [],
}

/** Both guest rooms are built alike: a bedroom with a bathroom on its left. */
const guestRoomShape: Omit<RoomPlan, "doors" | "fixtures"> = {
  width: 34,
  height: 18,
  walls: [
    // Bedroom
    box(6, 4, 11, 3), // back wall
    box(17, 4, 1, 11), // right wall
    box(6, 15, 11, 1), // front wall
    box(5, 5, 1, 5), // left wall, above the bathroom doorway
    box(5, 11, 1, 4), // left wall, below it
    // Bathroom
    box(1, 5, 4, 3), // back wall
    box(0, 5, 1, 7), // left wall
    box(0, 12, 5, 1), // front wall
  ],
  furniture: [
    { ...box(10, 7, 2, 1), kind: "wardrobe" },
    { ...box(12, 7, 1, 1), kind: "vase" },
    { ...box(16, 7, 1, 1), kind: "vase" },
    { ...box(7, 14, 1, 1), kind: "plant" },
    { ...box(15, 13, 1, 1), kind: "plant" },
    { ...box(2, 8, 1, 1), kind: "toilet" },
  ],
  floors: [
    { ...box(6, 7, 11, 8), kind: "bedroom" },
    { ...box(1, 8, 4, 4), kind: "bathroom" },
    { ...box(5, 10, 1, 1), kind: "bathroom" }, // doorway
  ],
  markers: {
    entrance: { x: 9, y: 8 },
    "guest-spot": { x: 9, y: 11 },
  },
}

const bed = {
  ...box(13, 7, 2, 2),
  type: "bed",
  seconds: 4,
  startsDone: true,
} as const

const room1: RoomPlan = {
  ...guestRoomShape,
  doors: [
    { ...box(8, 7, 2, 1), to: { map: "hallway", marker: "room-1-door" } },
  ],
  fixtures: [{ ...bed, id: "bed-1" }],
}

const room2: RoomPlan = {
  ...guestRoomShape,
  doors: [
    { ...box(8, 7, 2, 1), to: { map: "hallway", marker: "room-2-door" } },
  ],
  fixtures: [
    { ...bed, id: "bed-2" },
    {
      ...box(14, 11, 2, 1),
      id: "leak-1",
      type: "leak",
      seconds: 8,
      startsDone: false,
    },
  ],
}

const inn: InnPlan = {
  rooms: { hallway, "room-1": room1, "room-2": room2 },
  playerStart: { map: "hallway", marker: "room-1-door" },
  desk: { map: "hallway", marker: "desk" },
  guestRooms: {
    "room-1": {
      hallwayEntrance: { map: "hallway", marker: "room-1-door" },
      interiorEntrance: "entrance",
      guestDestination: "guest-spot",
      keySlot: { ...box(17, 5.5, 0.5, 0.5), map: "hallway", label: "1" },
    },
    "room-2": {
      hallwayEntrance: { map: "hallway", marker: "room-2-door" },
      interiorEntrance: "entrance",
      guestDestination: "guest-spot",
      keySlot: { ...box(18.25, 5.5, 0.5, 0.5), map: "hallway", label: "2" },
    },
  },
}

export const innWorld = buildWorld(inn)
