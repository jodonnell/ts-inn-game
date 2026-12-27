import { CONFIG, type CleanerId } from "./config"
import {
  box,
  type Door,
  type FixturePlan,
  type Junk,
  type InnPlan,
  type Litter,
  type Point,
  type Rect,
  type RoomPlan,
  type Wing,
  type World,
} from "./world"
import { sizeOfRoom, type RoomSize } from "./roomSizes"
import { buildWorld } from "./buildWorld"
import { WRAPPERS } from "./wrappers"

/*
 * The rooms of the inn, written by hand in tiles: x goes right and y goes down
 * from a room's top left corner, and box() takes x, y, width, height. `at` is
 * where that corner is in the inn, as in the floor plan of
 * docs/done/one-map-plan.md. Rooms side by side share the wall between them, and a
 * door in it is the same gap on both sides. Doors still take whoever goes
 * through to the other room at once.
 *
 * Walls, furniture and fixtures all block walking. Each thing is listed once.
 * Scenery is only there to look at, and never blocks anything.
 */

/** Where guests arrive and wait, with the front desk. */
const lobby: RoomPlan = {
  at: { x: 51, y: 9 },
  width: 16,
  height: 15,
  walls: [
    box(1, 3, 14, 1), // back wall, the manager's room's front wall
    box(0, 4, 1, 10), // left wall
    box(15, 4, 1, 10), // right wall
    box(1, 14, 14, 1), // front wall
  ],
  furniture: [
    // From the left wall, with the way around it at its right end
    { ...box(1, 7, 7, 1), kind: "desk" },
    { ...box(9, 4, 1, 1), kind: "stove" },
    // To sit in, clear of the ways between the desk and the doors, and each with
    // room to stand beside it. Below them one runs past along the front wall, so they end level
    // with each other: 1.4 tiles are enough for who doesn't line up first
    { ...box(7, 10, 2, 1), kind: "settee" },
    { ...box(4, 10.56, 1, 0.87), kind: "armchair" },
    { ...box(4, 11.72, 1, 0.87), kind: "armchair" },
    { ...box(7, 11.59, 2, 1), kind: "table" },
    { ...box(14, 4, 1, 1), kind: "coatstand" },
    { ...box(14, 10, 1, 3), kind: "games" },
    { ...box(14, 13, 1, 1), kind: "plant" },
    { ...box(1, 13, 1, 1), kind: "cart" },
  ],
  floors: [{ ...box(1, 4, 14, 10), kind: "lobby" }],
  windows: [
    // To both sides of the front door
    { x: 10.3, y: 4, facing: "south", width: 0.9, sill: 0.85 },
    { x: 14, y: 4, facing: "south", width: 1.2, sill: 1.02 },
    { x: 1, y: 12.3, facing: "east", width: 1.6, sill: 0.8 },
  ],
  lamps: [
    // Between the founder and the key rack
    { x: 4.6, y: 4, facing: "south", kind: "wall" },
    { x: 8.4, y: 4, facing: "south", kind: "wall" },
    { x: 11, y: 4, facing: "south", kind: "lantern" },
    { x: 13, y: 4, facing: "south", kind: "lantern" },
    { x: 1, y: 8.5, facing: "east", kind: "wall" },
  ],
  scenery: {
    rugs: [
      { ...box(6.1, 11.1, 3.8, 2.25), kind: "rug" },
      { ...box(11, 4.1, 2, 1.05), kind: "welcome" },
      // From the front door, and then along the desk to the bell
      { ...box(11.45, 5.3, 1.1, 2.75), kind: "carpet" },
      { ...box(4.2, 8.05, 8.35, 1.1), kind: "carpet" },
    ],
    // Between the armchairs
    standing: [{ ...box(4.1, 11.43, 0.8, 0.29), kind: "nightstand" }],
    hanging: [
      { x: 10.3, y: 4, facing: "south", width: 1.15, kind: "valance" },
      { x: 14, y: 4, facing: "south", width: 1.7, kind: "curtains" },
      { x: 1, y: 12.3, facing: "east", width: 2, kind: "valance" },
      { x: 1.6, y: 4, facing: "south", width: 0.54, kind: "clock" },
      { x: 4.14, y: 4, facing: "south", width: 0.42, kind: "portrait" },
      { x: 8.95, y: 4, facing: "south", width: 0.5, kind: "map" },
    ],
    onTop: [
      { x: 1.8, y: 7.5, kind: "lamp" },
      { x: 3.6, y: 7.55, kind: "register" },
      { x: 5, y: 7.6, kind: "bell" },
      { x: 6.2, y: 7.6, kind: "post" },
      { x: 7.4, y: 7.55, kind: "lamp" },
      { x: 4.5, y: 11.57, kind: "lamp" },
      { x: 7.4, y: 12.09, kind: "books" },
      { x: 7.9, y: 11.99, kind: "flowers" },
      { x: 8.45, y: 12.14, kind: "newspapers" },
    ],
  },
  markers: {
    desk: { x: 5, y: 8.6 },
    "manager-room-door": { x: 3, y: 6 },
    "hallway-door": { x: 3, y: 10 },
    "front-door": { x: 12, y: 5.5 },
    "passage-door": { x: 11, y: 12 },
    // For the good things: clear of doors, of the coffee machine, of the desk and of where
    // guests put down their luggage
    "by-games": { x: 13.45, y: 13.45 },
    "by-settee": { x: 9.6, y: 13.45 },
    "by-window": { x: 2.5, y: 12 },
    // In the open, before the settee and the chess table
    wedding: { x: 11.5, y: 11.5 },
  },
  doors: [
    { ...box(2, 4, 2, 1), to: { room: "manager-room", marker: "entrance" } },
    {
      ...box(1, 9, 1, 2),
      ...{ facing: "east", to: { room: "hallway", marker: "lobby-door" } },
    },
    { ...box(11, 4, 2, 1), to: { room: "street", marker: "front-door" } },
    // In the front wall, to the right of the settee and its table
    {
      ...box(10, 13, 2, 1),
      ...{ facing: "north", to: { room: "passage", marker: "lobby-door" } },
    },
  ],
  frontDoor: box(11, 4, 2, 1),
  // By the right wall, between the coat stand and the games table
  fixtures: [
    {
      ...box(14, 7, 1, 1),
      ...{ id: "coffee-machine", type: "coffee" },
      ...{ seconds: 3, startsDone: false },
    },
  ],
}

/** Along the front of the guest rooms, from the lobby. */
const hallway: RoomPlan = {
  at: { x: 0, y: 10 },
  width: 52,
  height: 11,
  walls: [
    box(1, 5, 50, 1), // back wall, the front wall of the guest rooms
    box(0, 6, 1, 4), // left wall
    box(51, 6, 1, 4), // right wall, the lobby's left wall
    box(1, 10, 50, 1), // front wall
  ],
  furniture: [
    // To the right of Room 5's and Room 3's doors, and at the far end
    { ...box(11, 6, 1, 1), kind: "cabinet" },
    { ...box(28, 6, 1, 1), kind: "cabinet" },
    { ...box(49, 6, 1, 1), kind: "cabinet" },
  ],
  floors: [{ ...box(1, 6, 50, 4), kind: "hallway" }],
  // At the end, as the guest rooms are behind the back wall
  windows: [{ x: 1, y: 8, facing: "east", width: 1.8, sill: 0.8 }],
  lamps: [
    // Along Room 5
    { x: 2.5, y: 6, facing: "south", kind: "wall" },
    { x: 7, y: 6, facing: "south", kind: "wall" },
    { x: 13.5, y: 6, facing: "south", kind: "wall" },
    // Along Room 3 and Room 1
    { x: 19.5, y: 6, facing: "south", kind: "wall" },
    { x: 24, y: 6, facing: "south", kind: "wall" },
    { x: 30.5, y: 6, facing: "south", kind: "wall" },
    { x: 36, y: 6, facing: "south", kind: "wall" },
    { x: 41, y: 6, facing: "south", kind: "wall" },
    { x: 47.5, y: 6, facing: "south", kind: "wall" },
  ],
  scenery: {
    rugs: [{ ...box(2.6, 7.4, 47.6, 1.2), kind: "runner" }],
    // In the corner past the last cabinet
    standing: [{ ...box(50.2, 6.1, 0.7, 0.7), kind: "umbrellas" }],
    hanging: [
      // Curtains there would hide the key of someone in front of them.
      { x: 1, y: 8, facing: "east", width: 2.1, kind: "valance" },
      // Along Room 5
      { x: 4.5, y: 6, facing: "south", width: 0.6, kind: "seascape" },
      { x: 5.9, y: 6, facing: "south", width: 0.5, kind: "map" },
      { x: 11.5, y: 6, facing: "south", width: 0.6, kind: "mirror" },
      { x: 15.6, y: 6, facing: "south", width: 0.65, kind: "landscape" },
      { x: 17.4, y: 6, facing: "south", width: 0.42, kind: "portrait" },
      // Along Room 3 and Room 1
      { x: 21.5, y: 6, facing: "south", width: 0.65, kind: "landscape" },
      { x: 23, y: 6, facing: "south", width: 0.42, kind: "portrait" },
      { x: 28.5, y: 6, facing: "south", width: 0.6, kind: "mirror" },
      { x: 32.6, y: 6, facing: "south", width: 0.6, kind: "seascape" },
      { x: 34.2, y: 6, facing: "south", width: 0.5, kind: "map" },
      { x: 38.4, y: 6, facing: "south", width: 0.42, kind: "portrait" },
      { x: 39.6, y: 6, facing: "south", width: 0.65, kind: "landscape" },
      { x: 50.4, y: 6, facing: "south", width: 0.8, kind: "hooks" },
    ],
    onTop: [
      { x: 11.5, y: 6.5, kind: "fern" },
      { x: 28.4, y: 6.45, kind: "flowers" },
      { x: 28.75, y: 6.6, kind: "books" },
      { x: 49.5, y: 6.45, kind: "fern" },
    ],
  },
  // What guests drop who have had a snack: see snacks.ts. On the runner, where no board is
  // broken, so that all others stay where they are
  litter: WRAPPERS.map((id) => ({
    ...{ ...box(46, 7.7, 0.6, 0.5), id, kind: "crisps" as const },
    startsAway: true as const,
  })),
  markers: {
    "room-3-door": { x: 26, y: 8 },
    "room-1-door": { x: 43, y: 8 },
    "room-5-door": { x: 9, y: 8 },
    "lobby-door": { x: 49, y: 9 },
    "supply-closet-door": { x: 45, y: 8 },
    "room-2-door": { x: 30, y: 8 },
    "room-4-door": { x: 13, y: 8 },
    // For the good things: against the wall, clear of all doors
    "past-room-1": { x: 35, y: 7 },
    "past-room-3": { x: 21.5, y: 7 },
  },
  doors: [
    { ...box(8, 6, 2, 1), to: { room: "room-5", marker: "entrance" } },
    { ...box(25, 6, 2, 1), to: { room: "room-3", marker: "entrance" } },
    { ...box(42, 6, 2, 1), to: { room: "room-1", marker: "entrance" } },
    // In the front wall, across from Room 5's and Room 3's
    {
      ...box(12, 9, 2, 1),
      ...{ facing: "north", to: { room: "room-4", marker: "entrance" } },
    },
    {
      ...box(29, 9, 2, 1),
      ...{ facing: "north", to: { room: "room-2", marker: "entrance" } },
    },
    // In the front wall, the first door on the left from the lobby, and out of
    // reach of the lobby's and Room 1's
    {
      ...box(44, 9, 2, 1),
      ...{ facing: "north", to: { room: "supply-closet", marker: "entrance" } },
    },
    {
      ...box(50, 8, 1, 2),
      ...{ facing: "west", to: { room: "lobby", marker: "hallway-door" } },
    },
  ],
  fixtures: [],
}

/** A guest room without what tells it from others of its shape. */
type GuestRoomShape = Omit<RoomPlan, "at" | "doors" | "fixtures" | "litter"> &
  Readonly<{ bed: Rect; landings: Landings }>

/**
 * The guest rooms are built alike: a bedroom with the door in the front wall,
 * to the hallway, and one in the left wall, to its own bathroom.
 */
const largeRoom: Omit<GuestRoomShape, "landings"> = {
  width: 18,
  height: 16,
  walls: [
    box(6, 4, 11, 3), // back wall
    box(17, 4, 1, 11), // right wall
    box(6, 15, 11, 1), // front wall
    box(5, 5, 1, 10), // left wall, the bathroom's right wall
  ],
  furniture: [
    { ...box(10, 7, 2, 1), kind: "wardrobe" },
    { ...box(12, 7, 1, 1), kind: "nightstand" },
    { ...box(16, 7, 1, 1), kind: "vase" },
    { ...box(6, 14, 1, 1), kind: "plant" },
    // Along the left wall, behind the bathroom's door,
    // where the camera sees who sits there
    { ...box(6, 7, 1, 2), kind: "writing-desk" },
    { ...box(7, 8, 1, 1), kind: "desk-chair" },
    { ...box(15, 13, 1, 1), kind: "plant" },
  ],
  floors: [{ ...box(6, 7, 11, 8), kind: "bedroom" }],
  windows: [
    { x: 6.8, y: 7, facing: "south", width: 1, sill: 0.85 },
    { x: 14, y: 7, facing: "south", width: 1.7, sill: 1.12 }, // over the bed
  ],
  lamps: [
    { x: 7.8, y: 7, facing: "south", kind: "wall" },
    { x: 12.6, y: 7, facing: "south", kind: "bedside" },
    { x: 15.4, y: 7, facing: "south", kind: "bedside" },
  ],
  scenery: {
    rugs: [{ ...box(10.3, 9.8, 3.3, 2.4), kind: "rug" }],
    standing: [
      { ...box(15.1, 7, 0.8, 0.8), kind: "nightstand" },
      { ...box(16.1, 13.1, 0.8, 1.4), kind: "trunk" },
    ],
    hanging: [
      { x: 6.8, y: 7, facing: "south", width: 1.45, kind: "curtains" },
      { x: 14, y: 7, facing: "south", width: 2.3, kind: "curtains" },
      { x: 16.05, y: 7, facing: "south", width: 0.5, kind: "seascape" },
      { x: 16.65, y: 7, facing: "south", width: 0.45, kind: "portrait" },
    ],
    onTop: [
      // At the back of the desk, clear of where one works at it
      { x: 6.35, y: 7.6, kind: "lamp" },
      { x: 11.2, y: 7.45, kind: "case" },
      { x: 12.35, y: 7.35, kind: "flowers" },
      { x: 12.72, y: 7.3, kind: "books" },
      { x: 15.5, y: 7.4, kind: "books" },
    ],
  },
  markers: {
    entrance: { x: 9, y: 13 },
    "guest-spot": { x: 9, y: 11 },
    "at-desk": { x: 8.8, y: 8.8 },
    "bathroom-door": { x: 8, y: 11 },
  },
  // Along the right wall, past the foot of the bed: out of the way, and far from
  // the door and where the guest settles. No wall hides it from the camera there.
  bin: { ...box(16, 11.25, 0.5, 0.5), startsWith: 0 },
  bed: box(13, 7, 2, 2),
}

/**
 * The same with its right wall three tiles further in, so that all but that end of
 * it is where it was: the doors, the bathroom and the desk. The rest of its plot is
 * empty until it is large. There is less of what only stands about.
 */
const smallRoom: Omit<GuestRoomShape, "landings"> = {
  width: 15,
  height: 16,
  walls: [
    box(6, 4, 8, 3), // back wall
    box(14, 4, 1, 11), // right wall
    // Front wall, past the corner: from there on the hallway's stands tall, and would
    // hide the bin with the door open
    box(6, 15, 9, 1),
    box(5, 5, 1, 10), // left wall, the bathroom's right wall
  ],
  furniture: [
    { ...box(6, 7, 1, 2), kind: "writing-desk" },
    { ...box(7, 8, 1, 1), kind: "desk-chair" },
    // Just wide enough to stay clear of the bed
    { ...box(8, 7, 1.65, 1), kind: "wardrobe" },
    { ...box(9.7, 7, 1, 1), kind: "nightstand" },
    { ...box(12.9, 7, 1, 1), kind: "nightstand" },
    { ...box(6, 14, 1, 1), kind: "plant" },
  ],
  floors: [{ ...box(6, 7, 8, 8), kind: "bedroom" }],
  windows: [
    { x: 6.8, y: 7, facing: "south", width: 1, sill: 0.85 },
    { x: 11.7, y: 7, facing: "south", width: 1.7, sill: 1.12 }, // over the bed
  ],
  lamps: [
    // Past the bathroom's door, as the wardrobe would hide one behind it
    { x: 6, y: 12.7, facing: "east", kind: "wall" },
    { x: 10.3, y: 7, facing: "south", kind: "bedside" },
    { x: 13.15, y: 7, facing: "south", kind: "bedside" },
  ],
  scenery: {
    rugs: [{ ...box(9.5, 9.7, 2.9, 2.1), kind: "rug" }],
    // Under the window, behind the chair
    standing: [{ ...box(7.1, 7.1, 0.8, 0.8), kind: "trunk" }],
    hanging: [
      { x: 6.8, y: 7, facing: "south", width: 1.45, kind: "curtains" },
      { x: 11.7, y: 7, facing: "south", width: 2.3, kind: "curtains" },
      { x: 6, y: 13.3, facing: "east", width: 0.5, kind: "seascape" },
      { x: 6, y: 13.9, facing: "east", width: 0.45, kind: "portrait" },
    ],
    onTop: [
      { x: 6.35, y: 7.6, kind: "lamp" },
      { x: 10.05, y: 7.35, kind: "flowers" },
      { x: 10.42, y: 7.3, kind: "books" },
      { x: 13.4, y: 7.4, kind: "books" },
    ],
  },
  markers: {
    entrance: { x: 9, y: 13 },
    // Nearer to the wall, for things to land clear of them
    "guest-spot": { x: 8.5, y: 10 },
    "at-desk": { x: 8.8, y: 8.8 },
    "bathroom-door": { x: 8, y: 11 },
  },
  // Near the corner far from the door, but clear of its walls: they would hide it
  // from the camera
  bin: { ...box(12.8, 14.12, 0.5, 0.5), startsWith: 0 },
  bed: box(10.7, 7, 2, 2),
}

/**
 * The guest rooms in front of the hallway face those behind it: the door to
 * the hallway is in the back wall, the hallway's front wall, at its left end,
 * a tile clear of the wardrobe, which would hide it from the camera.
 * Wardrobe, bed and nightstands stand along it as in the other rooms. There is
 * no window, as the hallway is behind and the front wall is never seen, and
 * pictures hang where the windows would be.
 */
const largeRoomInFront: Omit<GuestRoomShape, "landings"> = {
  width: 18,
  height: 10,
  walls: [
    box(6, 0, 11, 1), // back wall, the hallway's front wall
    box(17, 0, 1, 10), // right wall
    box(6, 9, 11, 1), // front wall
    box(5, 0, 1, 10), // left wall, the bathroom's right wall
  ],
  furniture: [
    { ...box(10, 1, 2, 1), kind: "wardrobe" },
    { ...box(12, 1, 1, 1), kind: "nightstand" },
    { ...box(16, 1, 1, 1), kind: "vase" },
    { ...box(11, 8, 1, 1), kind: "plant" },
    // Along the left wall, in front of the bathroom's door,
    // where the camera sees who sits there
    { ...box(6, 7, 1, 2), kind: "writing-desk" },
    { ...box(7, 8, 1, 1), kind: "desk-chair" },
    { ...box(15, 7, 1, 1), kind: "plant" },
  ],
  floors: [{ ...box(6, 1, 11, 8), kind: "bedroom" }],
  windows: [],
  lamps: [
    // Beside the door, as the wardrobe would hide one past it
    { x: 6.55, y: 1, facing: "south", kind: "wall" },
    { x: 12.6, y: 1, facing: "south", kind: "bedside" },
    { x: 15.4, y: 1, facing: "south", kind: "bedside" },
  ],
  scenery: {
    rugs: [{ ...box(10.3, 3.8, 3.3, 2.4), kind: "rug" }],
    standing: [
      { ...box(15.1, 1, 0.8, 0.8), kind: "nightstand" },
      { ...box(16.1, 7.1, 0.8, 1.4), kind: "trunk" },
    ],
    hanging: [
      { x: 14, y: 1, facing: "south", width: 1.3, kind: "landscape" },
      { x: 16.05, y: 1, facing: "south", width: 0.5, kind: "seascape" },
      { x: 16.65, y: 1, facing: "south", width: 0.45, kind: "portrait" },
    ],
    onTop: [
      // At the back of the desk, clear of where one works at it
      { x: 6.35, y: 7.6, kind: "lamp" },
      { x: 11.2, y: 1.45, kind: "case" },
      { x: 12.35, y: 1.35, kind: "flowers" },
      { x: 12.72, y: 1.3, kind: "books" },
      { x: 15.5, y: 1.4, kind: "books" },
    ],
  },
  markers: {
    entrance: { x: 8, y: 3 },
    "guest-spot": { x: 9, y: 5 },
    "at-desk": { x: 8.8, y: 8.2 },
    "bathroom-door": { x: 8, y: 6 },
  },
  // As in the other rooms: along the right wall, far from the door and the guest
  bin: { ...box(16, 5.25, 0.5, 0.5), startsWith: 0 },
  bed: box(13, 1, 2, 2),
}

/** The same with its right wall further in, as in the small rooms behind. */
const smallRoomInFront: Omit<GuestRoomShape, "landings"> = {
  width: 15,
  height: 10,
  walls: [
    box(6, 0, 8, 1), // back wall, the hallway's front wall
    box(14, 0, 1, 10), // right wall
    box(6, 9, 8, 1), // front wall
    box(5, 0, 1, 10), // left wall, the bathroom's right wall
  ],
  furniture: [
    { ...box(6, 7, 1, 2), kind: "writing-desk" },
    { ...box(7, 8, 1, 1), kind: "desk-chair" },
    // Along the left wall, behind the bathroom's door
    { ...box(6, 1.9, 1, 2), kind: "wardrobe" },
    { ...box(9.7, 1, 1, 1), kind: "nightstand" },
    { ...box(12.9, 1, 1, 1), kind: "nightstand" },
  ],
  floors: [{ ...box(6, 1, 8, 8), kind: "bedroom" }],
  windows: [],
  lamps: [
    { x: 6.55, y: 1, facing: "south", kind: "wall" },
    { x: 10.3, y: 1, facing: "south", kind: "bedside" },
    { x: 13.15, y: 1, facing: "south", kind: "bedside" },
  ],
  scenery: {
    rugs: [{ ...box(9.5, 3.7, 2.9, 2.1), kind: "rug" }],
    // In the corner between the door and the wardrobe
    standing: [{ ...box(6.1, 1.05, 0.8, 0.8), kind: "plant" }],
    hanging: [
      { x: 9.45, y: 1, facing: "south", width: 0.5, kind: "seascape" },
      { x: 11.7, y: 1, facing: "south", width: 1.3, kind: "landscape" },
      { x: 13.65, y: 1, facing: "south", width: 0.45, kind: "portrait" },
    ],
    onTop: [
      { x: 6.35, y: 7.6, kind: "lamp" },
      { x: 10.05, y: 1.35, kind: "flowers" },
      { x: 10.42, y: 1.3, kind: "books" },
      { x: 13.4, y: 1.4, kind: "books" },
    ],
  },
  markers: {
    entrance: { x: 8, y: 3 },
    "guest-spot": { x: 9, y: 5 },
    "at-desk": { x: 8.8, y: 8.2 },
    "bathroom-door": { x: 8, y: 6 },
  },
  // Near the corner far from the door and the guest, clear of its walls
  bin: { ...box(13.1, 8.05, 0.5, 0.5), startsWith: 0 },
  bed: box(10.7, 1, 2, 2),
}

/**
 * A guest room's door to its bathroom, in its left wall, so many tiles down
 * from the room's corner.
 */
const toBathroom = (room: string, y = 10): Door => ({
  ...box(6, y, 1, 2),
  ...{ facing: "east", to: { room: `${room}-bathroom`, marker: "entrance" } },
})

/**
 * The bathroom on the left of a guest room, with its corner at the room's.
 * Its right wall is the bedroom's left wall, with the door in it.
 */
const bathroomOf = (
  room: string,
  at: RoomPlan["at"],
  { hasWindow }: { hasWindow: boolean },
): RoomPlan => ({
  at,
  width: 6,
  height: 13,
  walls: [
    box(1, 5, 4, 3), // back wall
    box(0, 5, 1, 7), // left wall
    box(0, 12, 5, 1), // front wall
    box(5, 5, 1, 8), // right wall, the bedroom's left wall
  ],
  furniture: [
    { ...box(2, 8, 1, 1), kind: "toilet" },
    { ...box(1, 9, 1, 2), kind: "bath" },
    { ...box(4, 8, 1, 1), kind: "basin" },
  ],
  floors: [{ ...box(1, 8, 4, 4), kind: "bathroom" }],
  windows: hasWindow
    ? [{ x: 1, y: 10.1, facing: "east", width: 1.2, sill: 0.95 }]
    : [],
  lamps: [{ x: 3.9, y: 8, facing: "south", kind: "wall" }],
  scenery: {
    rugs: [{ ...box(2.2, 9.8, 0.8, 1.3), kind: "mat" }], // beside the bath
    // In the corner between the toilet and the bath, where nobody fits
    standing: [{ ...box(1.1, 8.1, 0.8, 0.8), kind: "plant" }],
    hanging: [
      ...(hasWindow
        ? [
            {
              x: 1,
              y: 10.1,
              facing: "east",
              width: 1.5,
              kind: "valance",
            } as const,
          ]
        : []),
      { x: 1.5, y: 8, facing: "south", width: 0.5, kind: "landscape" },
      { x: 4.47, y: 8, facing: "south", width: 0.5, kind: "mirror" },
    ],
    // Nothing to put anything on
    onTop: [],
  },
  markers: { entrance: { x: 3, y: 11 } },
  // In front of the basin, by the door, so the towels go back on it right
  // from the doorway
  rail: box(4, 9, 1, 1),
  doors: [
    {
      ...box(4, 10, 1, 2),
      ...{ facing: "west", to: { room, marker: "bathroom-door" } },
    },
  ],
  fixtures: [],
})

/*
 * Where each thing of a guest room may land, from its top left corner: two places
 * for each of the large ones, and all of these for any small one. Each is clear of
 * every other. All are in the open, out of the guest's way, and never in reach
 * together with a door or where they settle.
 */
const LARGE = ["towels", "pillow", "bottle", "tray"] as const
const SMALL = [
  ...(["newspaper", "tin", "crisps", "takeaway"] as const),
  ...(["shoe", "sock", "book", "cards"] as const),
]
const isLarge = (kind: Litter["kind"]): kind is (typeof LARGE)[number] =>
  LARGE.some((each) => each === kind)
type Landings = Readonly<
  Record<(typeof LARGE)[number] | "small", readonly Point[]>
>

const largeLandings: Landings = {
  towels: [
    { x: 8.2, y: 7.2 },
    { x: 14, y: 10.6 },
  ],
  pillow: [
    { x: 12.3, y: 10.2 },
    { x: 14.6, y: 11.35 },
  ],
  bottle: [
    { x: 13.1, y: 12.8 },
    { x: 12.2, y: 11.4 },
  ],
  tray: [
    { x: 14.95, y: 9.6 },
    { x: 12.95, y: 9.4 },
  ],
  small: [
    { x: 15.1, y: 8.2 },
    { x: 13.95, y: 13.35 },
    { x: 13.05, y: 10.35 },
    { x: 13.1, y: 11.9 },
    { x: 12.1, y: 11.95 },
    { x: 13, y: 13.3 },
    { x: 12.05, y: 13.3 },
  ],
}
const largeLandingsInFront: Landings = {
  towels: [
    { x: 12.1, y: 7.4 },
    { x: 14, y: 4.6 },
  ],
  pillow: [
    { x: 12.3, y: 4.2 },
    { x: 14.6, y: 5.35 },
  ],
  bottle: [
    { x: 13.1, y: 6.8 },
    { x: 12.2, y: 5.4 },
  ],
  tray: [
    { x: 14.95, y: 3.6 },
    { x: 12.95, y: 3.4 },
  ],
  small: [
    { x: 15.1, y: 2.2 },
    { x: 13.95, y: 7.35 },
    { x: 13.05, y: 4.35 },
    { x: 13.1, y: 5.9 },
    { x: 12.1, y: 5.95 },
    { x: 13, y: 7.3 },
    { x: 11.1, y: 6.6 },
  ],
}

/** Closer together, as all of them have to fit in a small room too. */
const smallLandings: Landings = {
  towels: [
    { x: 12.4, y: 9.65 },
    { x: 12.4, y: 11.15 },
  ],
  pillow: [
    { x: 12.65, y: 9.1 },
    { x: 11.65, y: 10.9 },
  ],
  bottle: [
    { x: 10.8, y: 10.9 },
    { x: 11.45, y: 12.2 },
  ],
  tray: [
    { x: 11, y: 10.05 },
    { x: 12.05, y: 12.65 },
  ],
  small: [
    { x: 11.3, y: 9.25 },
    { x: 12.4, y: 10.4 },
    { x: 10.45, y: 11.35 },
    { x: 11.4, y: 11.45 },
    { x: 12.45, y: 11.9 },
  ],
}
const smallLandingsInFront: Landings = {
  towels: [
    { x: 11.5, y: 3.25 },
    { x: 9.25, y: 7.65 },
  ],
  pillow: [
    { x: 11.5, y: 5.05 },
    { x: 9.55, y: 7 },
  ],
  bottle: [
    { x: 11.55, y: 4.05 },
    { x: 11.55, y: 4.55 },
  ],
  tray: [
    { x: 12, y: 6.65 },
    { x: 11.25, y: 7.55 },
  ],
  small: [
    { x: 12.45, y: 3.3 },
    { x: 12.45, y: 4.1 },
    { x: 12.45, y: 5.05 },
    { x: 12.4, y: 5.85 },
    { x: 11.3, y: 5.85 },
    { x: 10.65, y: 6.75 },
    { x: 10.25, y: 7.65 },
  ],
}

/** Of the small ones, none is larger than 0.9 by 0.7. */
const SIZES: Readonly<
  Record<Litter["kind"], Readonly<{ width: number; height: number }>>
> = {
  towels: { width: 0.9, height: 0.7 },
  pillow: { width: 0.7, height: 0.5 },
  bottle: { width: 0.8, height: 0.4 },
  tray: { width: 1.2, height: 0.8 },
  newspaper: { width: 0.85, height: 0.65 },
  tin: { width: 0.75, height: 0.45 },
  crisps: { width: 0.85, height: 0.7 },
  takeaway: { width: 0.8, height: 0.7 },
  shoe: { width: 0.9, height: 0.5 },
  sock: { width: 0.75, height: 0.5 },
  book: { width: 0.75, height: 0.6 },
  cards: { width: 0.9, height: 0.65 },
}

/** What can lie on the floor of a room, put away as a game starts but for some. */
const thingsOf = (
  idOf: (kind: Litter["kind"]) => string,
  places: Landings,
  startsAt: Partial<Record<Litter["kind"], Point>> = {},
): Litter[] =>
  [...LARGE, ...SMALL].map((kind) => {
    const landsAt = isLarge(kind) ? places[kind] : places.small
    return {
      ...{ ...(startsAt[kind] ?? landsAt[0]), ...SIZES[kind], kind, landsAt },
      id: idOf(kind),
      ...(!startsAt[kind] && { startsAway: true as const }),
    }
  })

/** Behind the hallway, and in front of it */
const BEHIND: Readonly<Record<RoomSize, GuestRoomShape>> = {
  small: { ...smallRoom, landings: smallLandings },
  large: { ...largeRoom, landings: largeLandings },
}
const IN_FRONT: Readonly<Record<RoomSize, GuestRoomShape>> = {
  small: { ...smallRoomInFront, landings: smallLandingsInFront },
  large: { ...largeRoomInFront, landings: largeLandingsInFront },
}

const bedOf = (id: string, area: Rect, startsDone = true): FixturePlan => ({
  ...{ ...area, type: "bed", seconds: 4, startsDone, id },
})

/** With its door in the front wall, to the hallway */
const roomBehind = (
  room: string,
  at: Point,
  { bed, landings, ...shape }: GuestRoomShape,
  outside = "hallway",
): RoomPlan => ({
  ...{ ...shape, at },
  doors: [
    {
      ...box(8, 14, 2, 1),
      ...{ facing: "north", to: { room: outside, marker: `${room}-door` } },
    },
    toBathroom(room),
  ],
  fixtures: [bedOf(room.replace("room", "bed"), bed)],
  litter: thingsOf((kind) => `${room}-${kind}`, landings),
})

/** With its door in the back wall */
const roomInFront = (
  room: string,
  at: Point,
  { bed, landings, ...shape }: GuestRoomShape,
  outside = "hallway",
): RoomPlan => ({
  ...{ ...shape, at },
  doors: [
    { ...box(7, 1, 2, 1), to: { room: outside, marker: `${room}-door` } },
    toBathroom(room, 5),
  ],
  fixtures: [bedOf(room.replace("room", "bed"), bed)],
  litter: thingsOf((kind) => `${room}-${kind}`, landings),
})

/** Where the towels and the pillow lie at first in the room nobody got to clean. */
const LEFT_LYING: Readonly<
  Record<RoomSize, Partial<Record<Litter["kind"], Point>>>
> = {
  small: {
    towels: smallLandings.towels[0],
    pillow: smallLandings.pillow[0],
  },
  large: { towels: { x: 8.2, y: 7.2 }, pillow: { x: 12.1, y: 8.9 } },
}

/**
 * West of Room 3, at the far end of the hallway, and built as it is. It is the
 * only free room as a game starts, and nobody got to clean it.
 */
const roomToClean = (at: Point, size: RoomSize): RoomPlan => {
  const { bed, landings, bin } = BEHIND[size]
  return {
    ...roomBehind("room-5", at, BEHIND[size]),
    fixtures: [bedOf("bed-5", bed, false)],
    // With room for two things, as many as are strewn. With 2, the story tests' times can't
    // be met: docs/open-questions.md, "Trash plan"
    bin: { ...bin!, startsWith: 1 },
    litter: thingsOf((kind) => `${kind}-1`, landings, LEFT_LYING[size]),
    strewn: 2,
  }
}

/** Where the plot of each guest room is, whatever its size. */
const PLOTS = {
  ...{ "room-1": { x: 34, y: 0 }, "room-3": { x: 17, y: 0 } },
  "room-5": { x: 0, y: 0 },
  // In front of the hallway: Room 2 west of the supply closet, with its bathroom
  // between it and Room 4, which is across from Room 5
  ...{ "room-2": { x: 22, y: 20 }, "room-4": { x: 5, y: 20 } },
}

/**
 * The bathroom on the left of a guest room in front of the hallway: built as
 * the others, with its back wall on the hallway's front wall.
 */
const bathroomInFront = (
  room: string,
  { x, y }: RoomPlan["at"],
  options: { hasWindow: boolean },
) => bathroomOf(room, { x, y: y - 5 }, options)

/** Where the manager lives. No guest comes here, and nothing in it is a job. */
const managerRoom: RoomPlan = {
  at: { x: 51, y: 3 },
  width: 10,
  height: 10,
  walls: [
    box(1, 1, 8, 3), // back wall
    box(0, 4, 1, 5), // left wall
    box(9, 4, 1, 5), // right wall
    box(1, 9, 8, 1), // front wall
  ],
  furniture: [
    { ...box(1, 4, 1, 2), kind: "bed" },
    { ...box(2, 4, 1, 1), kind: "nightstand" },
    { ...box(1, 6, 1, 2), kind: "daybed" },
    { ...box(7, 4, 2, 1), kind: "bureau" },
    { ...box(7, 5, 1, 1), kind: "chair" },
    { ...box(8, 8, 1, 1), kind: "plant" },
  ],
  floors: [{ ...box(1, 4, 8, 5), kind: "manager" }],
  // It lights the bed. There is none on the left, as Room 1 is there.
  windows: [{ x: 1.8, y: 4, facing: "south", width: 1, sill: 1.12 }],
  lamps: [
    { x: 2.8, y: 4, facing: "south", kind: "bedside" },
    { x: 6.95, y: 4, facing: "south", kind: "wall" },
    { x: 1, y: 6.45, facing: "east", kind: "wall" },
  ],
  scenery: {
    rugs: [{ ...box(3.2, 6.2, 3.8, 2.3), kind: "kilim" }],
    standing: [{ ...box(1.1, 8.1, 0.8, 0.8), kind: "trunk" }],
    hanging: [
      { x: 1.8, y: 4, facing: "south", width: 1.5, kind: "curtains" },
      { x: 3.5, y: 4, facing: "south", width: 0.55, kind: "seascape" },
      { x: 6.4, y: 4, facing: "south", width: 0.7, kind: "jacket" },
      { x: 8, y: 4, facing: "south", width: 1.1, kind: "notes" },
      { x: 1, y: 8, facing: "east", width: 1.5, kind: "shelf" },
    ],
    onTop: [
      { x: 2.3, y: 4.15, kind: "mug" },
      { x: 2.52, y: 4.38, kind: "phone" },
      { x: 7.32, y: 4.28, kind: "lamp" },
      { x: 7.85, y: 4.5, kind: "papers" },
      { x: 8.55, y: 4.3, kind: "books" },
      { x: 8.3, y: 4.6, kind: "mug" },
    ],
  },
  markers: {
    entrance: { x: 3, y: 7 },
    // Where players start: the first two where they would get up, and all clear
    // of the door
    "by-bed": { x: 2.6, y: 5.6 },
    "by-daybed": { x: 2.6, y: 6.75 },
    "on-rug": { x: 5.1, y: 7.2 },
    "by-desk": { x: 6.2, y: 7.2 },
  },
  doors: [
    {
      ...box(2, 8, 2, 1),
      ...{
        facing: "north",
        to: { room: "lobby", marker: "manager-room-door" },
      },
    },
  ],
  fixtures: [],
}

/**
 * Off the front of the hallway, by the lobby: shelves of what guest rooms are
 * stocked with, and a washer and a dryer for their linen. Its back wall is the
 * hallway's front wall, with the door in it. No guest comes here. It is so many tiles
 * deeper than it once was.
 */
const closetWith = (more: number): RoomPlan => ({
  at: { x: 39, y: 20 },
  width: 12,
  height: 6 + more,
  walls: [
    box(1, 0, 9, 1), // back wall, the hallway's front wall
    box(0, 0, 1, 6 + more), // left wall
    box(10, 0, 2, 6 + more), // right wall, up to the lobby's left wall
    box(1, 5 + more, 9, 1), // front wall
  ],
  furniture: [
    // Against the back wall, a tile from both sides of the door
    { ...box(1, 1, 1.5, 1), kind: "linens" },
    { ...box(2.5, 1, 1.5, 1), kind: "towels" },
    { ...box(7.5, 1, 1, 1), kind: "washer" },
    { ...box(8.5, 1, 1, 1), kind: "dryer" },
    // Against the right wall, where one walks round it to the can and the cellar
    ...(more > 0
      ? [
          { ...box(7, 5, 3, 0.5), kind: "larder" as const },
          // Against the left wall, on the way to the lean-to
          { ...box(1, 5.1, 0.7, 1.7), kind: "fuel" as const },
        ]
      : []),
  ],
  // In the front corner, on the side of the dryer. Nowhere is it in reach together with that,
  // or anything else along the back wall: a press there never takes out the bags.
  can: box(9.05, 4.05 + more, 0.9, 0.9),
  floors: [
    { ...box(1, 1, 9, 4), kind: "hallway" },
    ...(more > 0 ? [{ ...box(1, 5, 9, more), kind: "kitchen" as const }] : []),
  ],
  // The hallway is behind it, and the lobby beside it.
  windows: [],
  lamps: [
    { x: 1, y: 1.8, facing: "east", kind: "wall" },
    ...(more > 0
      ? [{ x: 1, y: 6.4, facing: "east" as const, kind: "wall" as const }]
      : []),
  ],
  scenery: {
    // Along the shelves and the machines
    rugs: [{ ...box(1.6, 2.3, 7.1, 0.9), kind: "runner" }],
    standing: [],
    hanging: [
      { x: 1, y: 3, facing: "east", width: 1.4, kind: "shelf" },
      // What it should hold, by the door
      { x: 7.5, y: 1, facing: "south", width: 0.8, kind: "notes" },
      { x: 8.7, y: 1, facing: "south", width: 1.5, kind: "toiletries" },
    ],
    onTop: [],
  },
  markers: {
    entrance: { x: 6, y: 3 },
    // In front of the shelves, but out of reach from where those are used
    "spare-bed": { x: 3.5, y: 4.4 },
    "cellar-door": { x: 7, y: 3.4 + more },
    "lean-to-door": { x: 3, y: 3.4 + more },
  },
  doors: [
    {
      ...box(5, 1, 2, 1),
      to: { room: "hallway", marker: "supply-closet-door" },
    },
    // In the front wall, clear of the can and of where the spare bed is
    {
      ...box(6, 4 + more, 2, 1),
      ...{ facing: "north", to: { room: "cellar", marker: "entrance" } },
    },
    ...(more > 0
      ? [
          {
            ...{ ...box(2, 4 + more, 2, 1), facing: "north" as const },
            to: { room: "lean-to", marker: "entrance" },
          },
        ]
      : []),
  ],
  fixtures: [],
})
/** Its cobwebs and broken boards are those that it had before: saves count them. */
const supplyCloset: RoomPlan = { ...closetWith(3), ranDownAs: closetWith(0) }

/**
 * What was built on behind the supply closet for the generator, as nobody wants the fumes of it
 * inside. It is beside the cellar, and one gets in from the closet only.
 */
const leanTo: RoomPlan = {
  // No further to the left, as Room 2 may grow as far as that
  at: { x: 39, y: 28 },
  width: 5,
  height: 8,
  walls: [
    box(1, 0, 3, 1), // back wall, the closet's front wall
    box(0, 0, 1, 8), // left wall
    box(4, 0, 1, 8), // right wall, the cellar's left wall
    box(1, 7, 3, 1), // front wall
  ],
  // Along the left wall, past the door
  furniture: [{ ...box(1, 4.2, 1.5, 0.9), kind: "generator" }],
  floors: [{ ...box(1, 1, 3, 6), kind: "passage" }],
  windows: [],
  lamps: [{ x: 1, y: 5.8, facing: "east", kind: "wall" }],
  scenery: {
    // Where one stands to fill it
    rugs: [{ ...box(1.2, 5.3, 1.2, 0.8), kind: "mat" }],
    standing: [],
    hanging: [{ x: 1, y: 2, facing: "east", width: 1, kind: "shelf" }],
    onTop: [],
  },
  markers: { entrance: { x: 3, y: 2 } },
  doors: [
    {
      ...box(2, 1, 2, 1),
      to: { room: "supply-closet", marker: "lean-to-door" },
    },
  ],
  fixtures: [],
}

const pieces = (kind: Junk["kind"], places: readonly Rect[]): Junk[] =>
  places.map((place, i) => ({ ...place, id: `old-${kind}-${i + 1}`, kind }))

/**
 * What the cellar is full of, but for its stairs and a way along them. There is a gap of a
 * tile here and there, in which nobody fits. About a third of it is in the way to the far
 * corner, whichever way one digs. Saves know the pieces by their ids.
 */
const JUNK: readonly Junk[] = [
  ...pieces("chair", [
    box(12, 5, 1, 1),
    box(8, 7, 1, 1),
    box(12, 4, 1, 1),
    box(10, 8, 1, 1),
    box(9, 9, 1, 1),
    box(8, 10, 1, 1),
    box(12, 7, 1, 1),
    box(10, 9, 1, 1),
    box(9, 10, 1, 1),
    box(10, 10, 1, 1),
    box(11, 10, 1, 1),
    box(12, 10, 1, 1),
  ]),
  ...pieces("wardrobe", [
    box(6, 4, 1, 2),
    box(11, 3, 2, 1),
    box(9, 6, 2, 1),
    box(9, 7, 1, 2),
    box(8, 8, 1, 2),
    box(11, 6, 2, 1),
    box(11, 7, 1, 2),
    box(11, 9, 2, 1),
  ]),
  ...pieces("bedframe", [
    box(1, 7, 2, 2),
    box(3, 6, 2, 2),
    box(11, 1, 2, 2),
    box(1, 9, 2, 2),
    box(3, 8, 2, 2),
    box(6, 6, 2, 2),
    box(10, 4, 2, 2),
    box(5, 9, 2, 2),
  ]),
]

/**
 * Under the inn: on the map it is in front of the supply closet, between Room 2 and the
 * kitchen, but its floor is so much lower. Stairs go down to it along its back wall, from a
 * landing before the door. See cellar.ts.
 */
const cellar: RoomPlan = {
  at: { x: 43, y: 28 },
  width: 14,
  height: 12,
  walls: [
    box(1, 0, 12, 1), // back wall, the closet's front wall
    box(0, 0, 1, 12), // left wall
    box(13, 0, 1, 12), // right wall, the kitchen's left wall
    box(1, 11, 12, 1), // front wall
  ],
  furniture: [],
  junk: JUNK,
  descent: {
    landing: box(1, 1, 3, 1.75),
    steps: box(4, 1, 4.5, 1.75),
    rise: 2,
  },
  floors: [{ ...box(1, 1, 12, 10), kind: "cellar" }],
  windows: [],
  // Clear of the heads of who is on the stairs
  lamps: [{ x: 9.25, y: 1, facing: "south", kind: "bare" }],
  markers: { entrance: { x: 3, y: 1.8 } },
  doors: [
    {
      ...box(2, 1, 2, 1),
      to: { room: "supply-closet", marker: "cellar-door" },
    },
  ],
  stuckDoor: { ...box(10, 10, 2, 1), facing: "north" },
  fixtures: [],
}

/**
 * In front of the lobby, across from its front door: a short landing, with the kitchen
 * straight ahead, and from there to the right. It is boarded up while all that is off it
 * is shut. One more door fits in its front wall between the two rooms there, with a room
 * up to 4 tiles wide behind it, and another at its right end.
 */
const passage: RoomPlan = {
  at: { x: 59, y: 23 },
  width: 19,
  height: 7,
  walls: [
    box(1, 0, 5, 1), // back wall of the landing, the lobby's front wall
    box(0, 0, 1, 7), // left wall
    box(6, 0, 1, 3), // right wall of the landing
    // Back wall of the rest: low by the landing, which it would hide, and then tall
    box(6, 3, 3, 1),
    box(9, 3, 9, 1),
    box(18, 3, 1, 4), // right wall
    box(1, 6, 17, 1), // front wall, the back wall of the rooms off it
  ],
  // At the far end, clear of the last door
  furniture: [{ ...box(16, 4, 1, 1), kind: "cabinet" }],
  floors: [
    { ...box(1, 1, 5, 3), kind: "passage" },
    { ...box(1, 4, 17, 2), kind: "passage" },
  ],
  // Rooms of the inn are on all sides.
  windows: [],
  lamps: [
    { x: 1, y: 2.2, facing: "east", kind: "wall" },
    { x: 10, y: 4, facing: "south", kind: "wall" },
    { x: 15.4, y: 4, facing: "south", kind: "wall" },
  ],
  scenery: {
    rugs: [
      { ...box(2.4, 1.2, 1.2, 2.8), kind: "runner" },
      { ...box(4.4, 4.4, 9.4, 1.2), kind: "runner" },
    ],
    standing: [{ ...box(17.2, 4.1, 0.7, 0.7), kind: "umbrellas" }],
    hanging: [
      { x: 1, y: 3.4, facing: "east", width: 0.9, kind: "shelf" },
      { x: 11.3, y: 4, facing: "south", width: 0.8, kind: "hooks" },
      { x: 12.7, y: 4, facing: "south", width: 0.42, kind: "portrait" },
      { x: 14, y: 4, facing: "south", width: 0.65, kind: "landscape" },
    ],
    onTop: [{ x: 16.5, y: 4.45, kind: "fern" }],
  },
  markers: {
    "lobby-door": { x: 3, y: 2.6 },
    "kitchen-door": { x: 3, y: 4.4 },
    "bar-door": { x: 15, y: 4.6 },
  },
  doors: [
    { ...box(2, 1, 2, 1), to: { room: "lobby", marker: "passage-door" } },
    {
      ...box(2, 5, 2, 1),
      ...{ facing: "north", to: { room: "kitchen", marker: "entrance" } },
    },
    {
      ...box(14, 5, 2, 1),
      ...{ facing: "north", to: { room: "bar", marker: "entrance" } },
    },
  ],
  fixtures: [],
}

/**
 * Off the passage, to the right. One comes in at the left, and gets behind the counter there.
 * Who serves stands between that and the bottles, in reach of all that it takes. It is shut
 * until the inn has bought it.
 */
const bar: RoomPlan = {
  at: { x: 72, y: 29 },
  width: 14,
  height: 9,
  walls: [
    box(1, 0, 12, 1), // back wall, the passage's front wall
    box(0, 0, 1, 9), // left wall
    box(13, 0, 1, 9), // right wall
    box(1, 8, 12, 1), // front wall
  ],
  furniture: [
    { ...box(5, 1, 5.6, 0.8), kind: "bottles" },
    { ...box(10.8, 1, 2.2, 0.8), kind: "barsink" },
    { ...box(5, 3.4, 8, 0.9), kind: "counter" },
    ...[5.4, 6.9, 8.4, 9.9, 11.4].map((x) => ({
      ...{ ...box(x, 4.4, 0.7, 0.7), kind: "barstool" as const },
    })),
    { ...box(3.6, 6.8, 3.2, 1.1), kind: "bartable" },
    { ...box(8.6, 6.8, 3.2, 1.1), kind: "bartable" },
    { ...box(1, 5.2, 0.8, 1.3), kind: "jukebox" },
  ],
  floors: [{ ...box(1, 1, 12, 7), kind: "bar" }],
  // Rooms of the inn are on all sides, and its front wall is never seen.
  windows: [],
  lamps: [
    { x: 4.2, y: 1, facing: "south", kind: "wall" },
    { x: 11.9, y: 1, facing: "south", kind: "wall" },
    { x: 1, y: 2.4, facing: "east", kind: "wall" },
    // On both tables
    { x: 5.2, y: 1, facing: "south", kind: "candle" },
    { x: 10.2, y: 1, facing: "south", kind: "candle" },
  ],
  scenery: {
    rugs: [{ ...box(1.9, 2.6, 2.6, 3.4), kind: "rug" }],
    // Between the last stool and the wall
    standing: [{ ...box(12.25, 4.4, 0.7, 0.7), kind: "plant" }],
    hanging: [{ x: 1, y: 3.9, facing: "east", width: 0.6, kind: "dartboard" }],
    onTop: [{ x: 12.6, y: 3.85, kind: "lamp" }],
  },
  markers: {
    entrance: { x: 2, y: 2.6 },
    behind: { x: 8, y: 2.6 },
  },
  doors: [{ ...box(1, 1, 2, 1), to: { room: "passage", marker: "bar-door" } }],
  fixtures: [],
}

/**
 * Off the passage, straight ahead from the lobby. Its back wall is the front wall of that,
 * with the door in it. It is shut until the inn has bought it, and no guest comes here.
 */
const kitchen: RoomPlan = {
  at: { x: 56, y: 29 },
  width: 12,
  height: 7,
  walls: [
    box(1, 0, 10, 1), // back wall, the passage's front wall
    box(0, 0, 1, 7), // left wall
    box(11, 0, 1, 7), // right wall
    box(1, 6, 10, 1), // front wall
  ],
  furniture: [
    // Along the back wall, a tile from both sides of the door
    { ...box(1, 1, 1.5, 1), kind: "trays" },
    { ...box(2.5, 1, 1.5, 1), kind: "toaster" },
    { ...box(8, 1, 1.1, 1), kind: "cooker" },
    { ...box(9.1, 1, 0.9, 1), kind: "sink" },
    { ...box(10, 1, 1, 1), kind: "rack" },
    // On either side of the door, out of the way of all else: what the chef chops on, and
    // sits on
    { ...box(4, 1, 0.95, 1), kind: "board" },
    { ...box(7.1, 1, 0.8, 0.8), kind: "stool" },
    // Along the front, where there was a wall in saves of before: a counter for all that can
    // be bought to cook with, which is bare until then, and for trays that are ready
    { ...box(1, 5, 1, 1), kind: "trash" },
    { ...box(2, 5, 0.9, 1), kind: "juicer" },
    { ...box(2.9, 5, 1.1, 1), kind: "griddle" },
    { ...box(4, 5, 3, 1), kind: "pass" },
    { ...box(7, 5, 1.1, 1), kind: "pot" },
    { ...box(8.1, 5, 0.65, 1), kind: "ham" },
    { ...box(8.75, 5, 0.65, 1), kind: "cheese" },
    { ...box(9.4, 5, 0.6, 1), kind: "tomato" },
    { ...box(10, 5, 1, 1), kind: "cabinet" },
  ],
  floors: [{ ...box(1, 1, 10, 5), kind: "kitchen" }],
  // The passage is behind it, and the front wall is never seen.
  windows: [],
  lamps: [
    { x: 4.6, y: 1, facing: "south", kind: "wall" },
    { x: 7.4, y: 1, facing: "south", kind: "wall" },
    { x: 1, y: 2.6, facing: "east", kind: "wall" },
  ],
  scenery: {
    rugs: [{ ...box(2, 3, 8, 0.9), kind: "runner" }],
    standing: [],
    hanging: [{ x: 1, y: 3.7, facing: "east", width: 1, kind: "shelf" }],
    onTop: [
      { x: 10.35, y: 5.4, kind: "mug" },
      { x: 10.65, y: 5.6, kind: "mug" },
    ],
  },
  markers: { entrance: { x: 6, y: 3 } },
  doors: [
    { ...box(5, 1, 2, 1), to: { room: "passage", marker: "kitchen-door" } },
  ],
  fixtures: [],
}

/**
 * Outside the front door: a strip of street between the inn and a low wall,
 * east of the manager's room. Players take bags out here, and guests who leave
 * go off along it. They still first appear at the desk.
 */
const street: RoomPlan = {
  at: { x: 60, y: 8 },
  width: 13,
  height: 5,
  walls: [
    box(0, 0, 13, 1), // back wall, low, across the street
    box(0, 1, 1, 3), // left wall, the manager's room's right wall
    box(12, 1, 1, 3), // right wall
    box(1, 4, 11, 1), // front wall, the lobby's back wall
  ],
  furniture: [],
  floors: [{ ...box(1, 1, 11, 3), kind: "street" }],
  windows: [],
  // On a post by the wall across the street, between the door and the bin
  lamps: [{ x: 7, y: 1, facing: "south", kind: "street" }],
  scenery: {
    // Before the front door
    rugs: [{ ...box(2.2, 2.2, 1.6, 0.7), kind: "doormat" }],
    // In the corner past the bin, where nobody fits
    standing: [{ ...box(11.1, 1.1, 0.8, 0.8), kind: "plant" }],
    hanging: [],
    onTop: [],
  },
  markers: {
    "front-door": { x: 3, y: 2.5 },
    // By the wall across the street, out of the way to the door and the bin
    "smoking-spot": { x: 5.3, y: 1.6 },
    // Before the bin, at the far end
    "way-out": { x: 11.3, y: 3 },
  },
  doors: [
    {
      ...box(2, 3, 2, 1),
      ...{ facing: "north", to: { room: "lobby", marker: "front-door" } },
    },
  ],
  frontDoor: box(2, 3, 2, 1),
  fixtures: [],
  // At the far end from the door, against the wall across the street
  dumpster: box(9, 1, 2, 1),
}

type GuestRoomPlan = InnPlan["guestRooms"][string]

/** The guest room of this number, with its key on the rack behind the desk. */
const guestRoom = (
  number: number,
  own: Pick<
    GuestRoomPlan,
    "sleepers" | "reservedOn" | "closesOn" | "mouse"
  > = {},
): GuestRoomPlan => ({
  hallwayEntrance: { room: "hallway", marker: `room-${number}-door` },
  interiorEntrance: "entrance",
  guestDestination: "guest-spot",
  atDesk: "at-desk",
  keySlot: {
    // The hooks are 0.6 tiles apart, so that five fit before the end of the desk.
    ...box(5 + (6 * (number - 1)) / 10, 3.5, 0.5, 0.5),
    ...{ room: "lobby", label: `${number}` },
  },
  bathroom: `room-${number}-bathroom`,
  ...own,
})

/** A guest room of a wing: behind its hallway or in front of it, and maybe boarded up. */
type WingRoom = Readonly<{
  number: number
  side: "behind" | "inFront"
  isBoardedUp?: true
}>

/**
 * A wing as it is written: its hallway goes off to the right from a room of the inn, with
 * its rooms along it in this order, from there on, and by turns behind it and in front.
 */
type WingPlan = Readonly<{
  hallway: string
  /** Who can be hired to clean it, by their id in the config */
  cleaner: CleanerId
  rooms: readonly WingRoom[]
  /** Where the keys of its rooms hang: the hook of the first of them, and each one's label */
  keys: Readonly<{ room: string; first: Point; apart: number }>
}> &
  (
    | Readonly<{
        /** Where the corner of the hallway is, with its left wall on the right wall of that room */
        at: Point
        /** That room, the door to it in there, and the place before that */
        joins: Site & Readonly<{ before: Point }>
        over?: undefined
      }>
    | Readonly<{
        /** It is the floor above this wing, or above this floor: see `stairwellOf`. */
        over: string
      }>
  )

type Site = NonNullable<Wing["site"]>
type WingPlans = Readonly<Record<string, WingPlan>>

/**
 * Every wing that the inn can have, and every floor above one, in the order in which they
 * are built.
 */
export const WINGS: Readonly<Record<string, WingPlan>> = {
  "east-wing": {
    cleaner: "ramona",
    hallway: "east-hallway",
    at: { x: 66, y: 10 },
    // Between the coffee machine and the games table
    joins: {
      ...{ ...box(14, 8, 1, 2), room: "lobby", facing: "west" },
      before: { x: 13, y: 9 },
    },
    rooms: [
      { number: 6, side: "behind" },
      { number: 7, side: "inFront" },
      { number: 8, side: "behind" },
      { number: 9, side: "inFront", isBoardedUp: true },
      { number: 10, side: "behind", isBoardedUp: true },
    ],
    // On the left wall behind the desk. Whoever faces it has the first on their left.
    // They are as close as this to have each be the nearest from somewhere along the wall.
    keys: { room: "lobby", first: { x: 0.5, y: 6.35 }, apart: -0.55 },
  },
  "second-floor": {
    cleaner: "mortimer",
    hallway: "second-hallway",
    over: "east-wing",
    rooms: [
      { number: 201, side: "behind" },
      { number: 202, side: "inFront" },
      { number: 203, side: "behind" },
      { number: 204, side: "inFront", isBoardedUp: true },
      { number: 205, side: "behind", isBoardedUp: true },
    ],
    // On the same wall by the front corner, where a window was, as far from the door to the
    // hallway as they can be
    keys: { room: "lobby", first: { x: 0.5, y: 13.2 }, apart: -0.5 },
  },
}

/**
 * How far down the map each floor is from the one below: so far that whatever goes by how
 * near two places are finds nothing of another floor near: see `DEEPEST` in stairs.ts.
 */
const FLOORS_APART = 96

/** Where the corner of the hallway of a wing or a floor is. */
const cornerOf = (plan: WingPlan, plans: WingPlans): Point => {
  if (plan.over === undefined) return plan.at
  const { x, y } = cornerOf(plans[plan.over], plans)
  return { x, y: y + FLOORS_APART }
}

/** The floor right above a wing or a floor, if it is one of these. */
const floorOver = (name: string, plans: WingPlans) =>
  Object.values(plans).find(({ over }) => over === name)

/** Where the arch to its stairs is in a hallway: in the front wall, at its left end */
const ARCH = { ...box(8.5, 9, 2, 1), facing: "north" } as const
/** The steps in a stairwell: those up at the back, and those down at the front */
const STEPS_UP = box(2.75, 4, 5.25, 2)
const STEPS_DOWN = { x: 2.75, y: 8 }
/** How many tiles a floor is above the one below */
// As high as walls are drawn
const RISE = 2

const stairwellIn = (hallway: string) => `${hallway}-stairs`

/** How much of the hallway each room behind it takes, with its bathroom */
const PLOT = 17
/** and how far the first is from the start of that: clear of the street. */
const PLOTS_FROM = 6

/** Where along the hallway the plot of each room begins, by the order they are in. */
const plotsOf = ({ rooms }: WingPlan) =>
  rooms.map(({ number, side }, i) => {
    const before = rooms.slice(0, i).filter((each) => each.side === side).length
    // Those in front are set off, for no two doors to be right across from each other.
    const from = PLOTS_FROM + before * PLOT + (side === "inFront" ? 5 : 0)
    return { room: `room-${number}`, side, from }
  })

/** What the place before the door to a wing is called. */
const markerTo = (name: string) => `${name}-door`

/** The hallway of a wing, furnished alike along each of the rooms behind it. */
const hallwayOf = (
  name: string,
  plan: WingPlan,
  at: Point,
  hasStairs: boolean,
): RoomPlan => {
  const plots = plotsOf(plan)
  const along = plots.filter(({ side }) => side === "behind")
  const inside = PLOTS_FROM + along.length * PLOT - 1
  /** Something in so many tiles from where each of them begins */
  const each = <T>(make: (from: number, i: number) => T): T[] =>
    along.map(({ from }, i) => make(from, i))
  return {
    ...{ at, width: inside + 2, height: 11 },
    walls: [
      box(1, 5, inside, 1), // back wall, the front wall of the rooms behind it
      box(0, 6, 1, 4), // left wall, the right wall of the room it joins
      box(inside + 1, 6, 1, 4), // right wall
      box(1, 10, inside, 1), // front wall
    ],
    furniture: each((from) => ({
      ...box(from + 11, 6, 1, 1),
      kind: "cabinet" as const,
    })),
    floors: [{ ...box(1, 6, inside, 4), kind: "hallway" }],
    windows: [{ x: 3.6, y: 6, facing: "south", width: 1.2, sill: 0.9 }],
    lamps: along.flatMap(({ from }) =>
      [2.5, 7, 13.5].map((x) => ({
        ...{ x: from + x, y: 6, facing: "south" as const },
        kind: "wall" as const,
      })),
    ),
    scenery: {
      rugs: [{ ...box(2.6, 7.4, inside - 3.2, 1.2), kind: "runner" }],
      standing: [],
      hanging: [
        { x: 3.6, y: 6, facing: "south", width: 1.7, kind: "curtains" },
        ...along.flatMap(({ from }, i) =>
          (
            [
              [4.5, 0.6, i % 2 === 0 ? "seascape" : "landscape"],
              [5.9, 0.5, "map"],
              [11.5, 0.6, "mirror"],
              [15.6, 0.65, i % 2 === 0 ? "landscape" : "seascape"],
            ] as const
          ).map(([x, width, kind]) => ({
            ...{ x: from + x, y: 6, facing: "south" as const },
            ...{ width, kind },
          })),
        ),
      ],
      onTop: each((from, i) => ({
        ...{ x: from + 11.5, y: 6.45 },
        kind: i % 2 === 0 ? ("fern" as const) : ("flowers" as const),
      })),
    },
    markers: {
      ...(plan.over === undefined && { "way-out": { x: 3, y: 8 } }),
      ...(hasStairs && { stairs: { x: ARCH.x + ARCH.width / 2, y: 8 } }),
      ...Object.fromEntries(
        plots.map(({ room, side, from }) => [
          `${room}-door`,
          { x: from + (side === "behind" ? 9 : 8), y: 8 },
        ]),
      ),
    },
    doors: [
      ...(plan.over === undefined
        ? [
            {
              ...box(1, 7, 1, 2),
              facing: "east" as const,
              to: { room: plan.joins.room, marker: markerTo(name) },
            },
          ]
        : []),
      ...(hasStairs
        ? [
            {
              ...ARCH,
              to: { room: stairwellIn(plan.hallway), marker: "entrance" },
              isArch: true as const,
            },
          ]
        : []),
      ...plots.map(({ room, side, from }) =>
        side === "behind"
          ? {
              ...box(from + 8, 6, 2, 1),
              to: { room, marker: "entrance" },
            }
          : {
              ...box(from + 7, 9, 2, 1),
              facing: "north" as const,
              to: { room, marker: "entrance" },
            },
      ),
    ],
    fixtures: [],
  }
}

/**
 * The stairs off a hallway, right in front of its left end. All of them are alike: those up
 * are at the back, and those down before them, with a way in between. So who looks at the
 * ones doesn't have the others in the way.
 */
const stairwellOf = (
  hallway: string,
  { x, y }: Point,
  { leadsDown, leadsUp }: Readonly<{ leadsDown: boolean; leadsUp: boolean }>,
): RoomPlan => {
  const deep = leadsDown ? 10 : 6
  const { x: from, y: back, width, height } = STEPS_UP
  return {
    ...{ at: { x: x + 1, y: y + 10 }, width: 11, height: deep + 1 },
    walls: [
      box(1, 0, 9, 1), // back wall, the hallway's front wall
      box(0, 0, 1, deep), // left wall
      box(10, 0, 1, deep + 1), // right wall
      box(0, deep, 10, 1), // front wall
    ],
    furniture: [
      // What was never thrown away stands where the next stairs would begin.
      ...(leadsUp
        ? []
        : [{ ...box(from, back, width, height), kind: "stored" as const }]),
      // Nobody gets in under the head of the stairs.
      ...(leadsUp
        ? [{ ...box(1, back, from - 1, height), kind: "stairs" as const }]
        : []),
    ],
    floors: [{ ...box(1, 1, 9, deep - 1), kind: "hallway" }],
    windows: [],
    lamps: [
      { x: 2.2, y: 1, facing: "south", kind: "wall" },
      { x: 6.4, y: 1, facing: "south", kind: "wall" },
    ],
    scenery: {
      ...{ rugs: [], standing: [], onTop: [] },
      hanging: [
        { x: 3.6, y: 1, facing: "south", width: 0.6, kind: "landscape" },
        { x: 5, y: 1, facing: "south", width: 0.6, kind: "seascape" },
      ],
    },
    markers: { entrance: { x: ARCH.x - 1 + ARCH.width / 2, y: 2.5 } },
    doors: [
      {
        ...box(ARCH.x - 1, 1, ARCH.width, 1),
        to: { room: hallway, marker: "stairs" },
        isArch: true,
      },
    ],
    fixtures: [],
  }
}

/** All rooms of a wing, each with its bathroom, and its stairs if it has any. */
const roomsOfWing = (
  name: string,
  plan: WingPlan,
  sizeOf: (room: string) => RoomSize,
  /** Those that are built, and all that can be */
  [built, plans]: readonly [WingPlans, WingPlans],
): InnPlan["rooms"] => {
  const plots = plotsOf(plan)
  const { hallway } = plan
  const at = cornerOf(plan, plans)
  const leadsDown = plan.over !== undefined
  const leadsUp = floorOver(name, built) !== undefined
  const hasStairs = leadsDown || leadsUp
  const all = plots.map(({ room, side, from }): InnPlan["rooms"] => {
    const x = at.x + from
    const isLast = plots.findLast((each) => each.side === side)?.room === room
    if (side === "behind") {
      const plot = { x, y: at.y - 10 }
      return {
        [room]: roomBehind(room, plot, BEHIND[sizeOf(room)], hallway),
        [`${room}-bathroom`]: bathroomOf(room, plot, { hasWindow: false }),
      }
    }
    const plot = { x, y: at.y + 10 }
    const first = plots.find((each) => each.side === side)?.room === room
    return {
      [room]: roomInFront(room, plot, IN_FRONT[sizeOf(room)], hallway),
      [`${room}-bathroom`]: bathroomInFront(room, plot, {
        // The stairs are on the other side of its wall.
        hasWindow: first && !isLast && !hasStairs,
      }),
    }
  })
  return Object.assign(
    { [hallway]: hallwayOf(name, plan, at, hasStairs) },
    ...all,
    hasStairs && {
      [stairwellIn(hallway)]: stairwellOf(hallway, at, { leadsDown, leadsUp }),
    },
  )
}

/** The stairs to each floor that is built. */
const stairsTo = (built: WingPlans): NonNullable<InnPlan["stairs"]> =>
  Object.values(built).flatMap(({ hallway, over }) =>
    over === undefined
      ? []
      : [
          {
            lower: { room: stairwellIn(built[over].hallway), steps: STEPS_UP },
            upper: { room: stairwellIn(hallway), at: STEPS_DOWN },
            rise: RISE,
          },
        ],
  )

/** The rooms with doors to these wings, in the rooms that they join. */
const withDoorsTo = (
  rooms: InnPlan["rooms"],
  wings: readonly (readonly [string, WingPlan])[],
): InnPlan["rooms"] =>
  wings.reduce((now, [name, plan]) => {
    if (plan.over !== undefined) return now
    const { hallway, joins } = plan
    const { room, before, ...door } = joins
    const { markers, doors } = now[room]
    const joined: RoomPlan = {
      ...now[room],
      markers: { ...markers, [markerTo(name)]: before },
      doors: [...doors, { ...door, to: { room: hallway, marker: "way-out" } }],
    }
    return { ...now, [room]: joined }
  }, rooms)

/** How wide and high the place of a key on a rack is. */
const KEY_SIZE = 0.5

/** The guest rooms of a wing, each with its key on the wing's own rack. */
const guestRoomsOfWing = ({
  hallway,
  rooms,
  keys: { room, first, apart },
}: WingPlan): InnPlan["guestRooms"] =>
  Object.fromEntries(
    rooms.map(({ number }, i) => [
      `room-${number}`,
      {
        ...guestRoom(number),
        hallwayEntrance: { room: hallway, marker: `room-${number}-door` },
        keySlot: {
          ...box(first.x, first.y + i * apart, KEY_SIZE, KEY_SIZE),
          ...{ room, label: `${number}`, facing: "east" as const },
        },
      },
    ]),
  )

/** Where who stands behind the desk only sees to guests: clear of the keys of wings too. */
const behindDesk = (wings: readonly WingPlan[]) => {
  const end = 8
  const reach = CONFIG.reach / CONFIG.unitsPerTile
  const left = Math.max(
    1,
    ...wings.map(({ keys: { first } }) => first.x + KEY_SIZE + reach),
  )
  return box(left, 5, end - left, 2)
}

/** The keys of floors hang where a window was. */
const withoutWindowAt = (
  room: RoomPlan,
  [y, end]: readonly [number, number],
) => {
  const isClear = (each: Point & { facing: string; width: number }) =>
    each.facing !== "east" ||
    each.y + each.width / 2 <= y ||
    each.y - each.width / 2 >= end
  return {
    ...room,
    windows: room.windows.filter(isClear),
    scenery: {
      ...room.scenery!,
      hanging: room.scenery!.hanging.filter(isClear),
    },
  }
}

/** The rooms with the walls clear on which the keys of these wings hang. */
const withKeysOf = (
  rooms: InnPlan["rooms"],
  wings: WingPlans,
): InnPlan["rooms"] =>
  Object.values(wings).reduce((now, { rooms: own, keys }) => {
    const { room, first, apart } = keys
    const last = first.y + (own.length - 1) * apart
    const along = [
      Math.min(first.y, last),
      Math.max(first.y, last) + KEY_SIZE,
    ] as const
    return { ...now, [room]: withoutWindowAt(now[room], along) }
  }, rooms)

/** Where a wing or a floor is to be built, if what it is built onto is there. */
const siteOf = (plan: WingPlan, built: WingPlans): Site | undefined => {
  if (plan.over === undefined) {
    const { before: _, ...site } = plan.joins
    void _
    return site
  }
  if (!Object.hasOwn(built, plan.over)) return undefined
  const { hallway, over } = built[plan.over]
  // Those of the first floor above have yet to be built. Later they only go on.
  return over === undefined
    ? { ...ARCH, room: hallway }
    : { ...box(3, 1, 2, 1), room: stairwellIn(hallway), facing: "south" }
}

/** What rules know of a wing. */
const wingOf = (plan: WingPlan, built: WingPlans): Wing => {
  const { hallway, cleaner, rooms, over } = plan
  const site = siteOf(plan, built)
  const named = (all: readonly WingRoom[]) =>
    all.map(({ number }) => `room-${number}`)
  return {
    ...{ hallway, guestRooms: named(rooms), ...(site && { site }) },
    ...(over !== undefined && { over }),
    boardedUp: named(rooms.filter(({ isBoardedUp }) => isBoardedUp)),
    cleaner,
  }
}

type GuestRoomName = keyof typeof PLOTS

/** The day on which the storm gets into the two rooms at the far end of the hallway. */
// Saturday
const STORM_GETS_IN = 1

/** The inn with each guest room as large as this says. All else stays where it is. */
export const innPlanWith = (
  sizeOf: (room: string) => RoomSize,
  /** The wings that it has, by their names. */
  built: readonly string[] = [],
  /** All that it can have */
  plans: WingPlans = WINGS,
): InnPlan => {
  const has = (name: string): boolean => {
    const { over } = plans[name]
    return built.includes(name) && (over === undefined || has(over))
  }
  const wings = Object.entries(plans).filter(([name]) => has(name))
  const those: WingPlans = Object.fromEntries(wings)
  const behind = (room: GuestRoomName) =>
    roomBehind(room, PLOTS[room], BEHIND[sizeOf(room)])
  const inFront = (room: GuestRoomName) =>
    roomInFront(room, PLOTS[room], IN_FRONT[sizeOf(room)])
  // Those without a window have another room on the other side of the wall.
  const bathBehind = (room: GuestRoomName, hasWindow = false) =>
    bathroomOf(room, PLOTS[room], { hasWindow })
  const bathInFront = (room: GuestRoomName, hasWindow = false) =>
    bathroomInFront(room, PLOTS[room], { hasWindow })
  const rooms: InnPlan["rooms"] = {
    ...{ lobby, hallway },
    "room-3": behind("room-3"),
    "room-1": behind("room-1"),
    "room-5": roomToClean(PLOTS["room-5"], sizeOf("room-5")),
    "room-3-bathroom": bathBehind("room-3"),
    "room-1-bathroom": bathBehind("room-1"),
    "room-5-bathroom": bathBehind("room-5", true),
    "room-2": inFront("room-2"),
    "room-4": inFront("room-4"),
    "room-2-bathroom": bathInFront("room-2"),
    "room-4-bathroom": bathInFront("room-4", true),
    "manager-room": managerRoom,
    "supply-closet": supplyCloset,
    kitchen,
    bar,
    passage,
    street,
    cellar,
    "lean-to": leanTo,
  }
  return {
    rooms: Object.assign(
      {},
      withKeysOf(withDoorsTo(rooms, wings), those),
      ...wings.map(([name, wing]) =>
        roomsOfWing(name, wing, sizeOf, [those, plans]),
      ),
    ),
    stairs: stairsTo(those),
    wings: Object.fromEntries(
      Object.entries(plans).map(([name, wing]) => [name, wingOf(wing, those)]),
    ),
    playerStarts: [
      { room: "manager-room", marker: "by-bed" },
      { room: "manager-room", marker: "by-daybed" },
      { room: "manager-room", marker: "on-rug" },
      { room: "manager-room", marker: "by-desk" },
    ],
    desk: { room: "lobby", marker: "desk" },
    wayOut: { room: "street", marker: "way-out" },
    smokingSpot: { room: "street", marker: "smoking-spot" },
    // Those in the lobby, and then down the hallway
    goods: [
      { room: "lobby", marker: "by-games" },
      { room: "lobby", marker: "by-settee" },
      { room: "lobby", marker: "by-window" },
      { room: "hallway", marker: "past-room-1" },
      { room: "hallway", marker: "past-room-3" },
    ],
    counter: {
      room: "lobby",
      // Not right at the wall, where one reaches for keys and the manager's door
      behind: behindDesk(wings.map(([, wing]) => wing)),
      front: box(1, 8, 13, 1),
    },
    // Past the settee, where there is nothing to use, and clear of the front wall, which
    // would hide it
    luggage: {
      room: "lobby",
      ...{ area: box(10, 11, 4, 2), beside: { x: 12, y: 10.5 } },
    },
    // Between the lamp and the guest book, near the doors that players come from
    phone: { ...box(2.5, 7.32, 0.4, 0.36), room: "lobby" },
    // Two thirds of the hallway away from the lobby, between Room 3 and Room 5, which one
    // walks to from the start: so it can have been seen before it is looked for in the dark
    fuseBox: { ...box(17.85, 5.5, 0.5, 0.5), room: "hallway" },
    // The sign stands against the wall across the street, where the light of it falls in at
    // the manager's window. Its switch is on the wall beside that, clear of what hangs there.
    vacancy: {
      sign: { ...box(1.8, 0.5, 2.4, 0.5), room: "street" },
      switch: { ...box(5.4, 3.5, 0.5, 0.5), room: "manager-room" },
    },
    ...{ kitchen: "kitchen", bar: "bar" },
    ...{ passage: "passage", cellar: "cellar" },
    guestRooms: {
      "room-1": guestRoom(1, {
        sleepers: [{ personality: "easygoing", cameOn: -1, checksOut: 0 }],
        reservedOn: 0,
      }),
      "room-2": guestRoom(2, {
        // Until Sunday, for one at least to check out then
        sleepers: [{ personality: "ordinary", cameOn: -1, checksOut: 2 }],
      }),
      "room-3": guestRoom(3, {
        sleepers: [{ personality: "hurried", cameOn: -1, checksOut: 1 }],
        mouse: { before: "room-5" },
      }),
      "room-4": guestRoom(4, {
        sleepers: [{ personality: "ordinary", cameOn: -2, checksOut: 0 }],
        closesOn: STORM_GETS_IN,
      }),
      "room-5": guestRoom(5, { closesOn: STORM_GETS_IN }),
      ...Object.assign({}, ...wings.map(([, wing]) => guestRoomsOfWing(wing))),
    },
  }
}

export const innPlan = innPlanWith(sizeOfRoom)
export const innWorld = buildWorld(innPlan)

const GROWN = new Map<string, World>()
/** The inn with these wings of it built, by their names. */
export const innWith = (built: readonly string[]): World => {
  const names = Object.keys(WINGS).filter((name) => built.includes(name))
  if (names.length === 0) return innWorld
  const key = names.join()
  const known = GROWN.get(key)
  if (known) return known
  const world = buildWorld(innPlanWith(sizeOfRoom, names), CONFIG, innWorld)
  GROWN.set(key, world)
  return world
}
