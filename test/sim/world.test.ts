import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import {
  box,
  findRoom,
  roomAt,
  type InnPlan,
  type Rect,
  type RoomPlan,
} from "@/src/sim/world"
import { buildWorld } from "@/src/sim/buildWorld"

/** A plan that a test may change, to break it. */
type Draft<T> = { -readonly [Key in keyof T]: Draft<T[Key]> }

/** A made-up room of 10 by 5 tiles, at the corner of the inn. */
const room = (fields: Partial<Draft<RoomPlan>> = {}): Draft<RoomPlan> => ({
  at: { x: 0, y: 0 },
  width: 10,
  height: 5,
  walls: [],
  furniture: [],
  floors: [],
  windows: [],
  lamps: [],
  markers: {},
  doors: [],
  fixtures: [],
  ...fields,
})

/** A hall and one guest room, joined by doors. */
const smallInn = (): Draft<InnPlan> => ({
  rooms: {
    hall: room({
      markers: { outside: { x: 4, y: 2 } },
      doors: [{ ...box(4, 1, 2, 1), to: { room: "den", marker: "inside" } }],
    }),
    den: room({
      at: { x: 20, y: 0 },
      markers: { inside: { x: 1, y: 2 }, middle: { x: 5, y: 3 } },
      doors: [{ ...box(1, 1, 2, 1), to: { room: "hall", marker: "outside" } }],
      fixtures: [
        {
          ...box(7, 1, 2, 2),
          id: "bed",
          type: "bed",
          seconds: 4,
          startsDone: true,
        },
      ],
    }),
  },
  playerStarts: [
    { room: "hall", marker: "outside" },
    { room: "den", marker: "middle" },
  ],
  desk: { room: "hall", marker: "outside" },
  guestRooms: {
    den: {
      hallwayEntrance: { room: "hall", marker: "outside" },
      interiorEntrance: "inside",
      guestDestination: "middle",
      keySlot: { ...box(8, 0.5, 0.5, 0.5), room: "hall", label: "1" },
    },
  },
})

/** Where the den of the small inn is, in units: 20 tiles to the right. */
const DEN = 64000

/** Builds only some rooms, beside a lobby where players start. */
const buildMaps = (rooms: Record<string, RoomPlan>) =>
  buildWorld({
    guestRooms: {},
    playerStarts: [{ room: "lobby", marker: "start" }],
    desk: { room: "lobby", marker: "start" },
    rooms: {
      ...rooms,
      lobby: room({
        at: { x: 100, y: 100 },
        markers: { start: { x: 0, y: 0 } },
      }),
    },
  }).rooms

/** The lines of the error building the inn throws. */
const problemsOf = (inn: InnPlan) => {
  try {
    buildWorld(inn)
  } catch (error) {
    return (error as Error).message.split("\n")
  }
  return []
}

describe("buildWorld", () => {
  it("puts each room, and all in it, at its place in the inn", () => {
    const { attic } = buildMaps({
      attic: room({
        at: { x: 20, y: 1 },
        walls: [box(0, 0, 10, 1)],
        furniture: [{ ...box(1, 2, 1, 1), kind: "vase" }],
        floors: [{ ...box(0, 1, 10, 4), kind: "bedroom" }],
        windows: [{ x: 2, y: 1, facing: "south", width: 1, sill: 0.9 }],
        lamps: [{ x: 3, y: 1, facing: "south", kind: "wall" }],
        scenery: {
          rugs: [{ ...box(4, 2, 1, 1), kind: "rug" }],
          standing: [{ ...box(5, 2, 1, 1), kind: "trunk" }],
          hanging: [{ x: 6, y: 1, facing: "south", width: 1, kind: "map" }],
          onTop: [{ x: 1.5, y: 2.5, kind: "flowers" }],
        },
        markers: { hatch: { x: 3.5, y: 3.5 } },
        doors: [{ ...box(7, 1, 2, 1), to: { room: "attic", marker: "hatch" } }],
        frontDoor: box(3, 1, 2, 1),
        fixtures: [
          {
            ...box(8, 3, 1, 1),
            ...{ id: "cot", type: "bed", seconds: 1, startsDone: true },
          },
        ],
        litter: [{ ...box(1, 4, 1, 1), id: "cup", kind: "tray" }],
      }),
    })
    const [x, y] = [DEN, 3200]
    expect(attic).toMatchObject({ x, y, width: 32000, height: 16000 })
    const at = (tilesX: number, tilesY: number) => ({
      x: x + tilesX * 3200,
      y: y + tilesY * 3200,
    })
    expect(attic.walls[0]).toMatchObject(at(0, 0))
    expect(attic.furniture[0]).toMatchObject(at(1, 2))
    expect(attic.floors[0]).toMatchObject(at(0, 1))
    expect(attic.windows[0]).toMatchObject(at(2, 1))
    expect(attic.lamps[0]).toMatchObject(at(3, 1))
    expect(attic.scenery.rugs[0]).toMatchObject(at(4, 2))
    expect(attic.scenery.standing[0]).toMatchObject(at(5, 2))
    expect(attic.scenery.hanging[0]).toMatchObject(at(6, 1))
    expect(attic.scenery.onTop[0]).toMatchObject(at(1.5, 2.5))
    expect(attic.markers.hatch).toEqual(at(3.5, 3.5))
    expect(attic.doors[0]).toMatchObject(at(7, 1))
    expect(attic.frontDoor).toMatchObject(at(3, 1))
    expect(attic.fixtures[0]).toMatchObject(at(8, 3))
    expect(attic.litter[0]).toMatchObject(at(1, 4))
  })

  it("puts the key slots and the counter in their rooms", () => {
    const inn = smallInn()
    inn.rooms.hall.at = { x: 0, y: 10 }
    inn.counter = {
      room: "hall",
      ...{ behind: box(1, 1, 4, 1), front: box(1, 3, 4, 1) },
    }
    const world = buildWorld(inn)
    expect(world.guestRooms.den.keySlot).toMatchObject({ x: 25600, y: 33600 })
    expect(world.counter).toMatchObject({
      behind: { x: 3200, y: 35200 },
      front: { x: 3200, y: 41600 },
    })
  })

  it("lets rooms share a wall, but no floor of one be on another", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    hall.walls = [box(0, 4, 10, 1)]
    hall.floors = [{ ...box(0, 0, 10, 4), kind: "hallway" }]
    den.at = { x: 0, y: 4 }
    den.walls = [box(0, 0, 10, 1)]
    den.floors = [{ ...box(0, 1, 10, 4), kind: "bedroom" }]
    den.markers = { inside: { x: 1, y: 2 }, middle: { x: 5, y: 3 } }
    den.fixtures = []
    expect(problemsOf(inn)).toEqual([])
    den.at = { x: 0, y: 3.5 }
    inn.rooms.attic = room({
      ...{ at: { x: 5, y: 0 }, width: 0 },
      floors: [{ ...box(0, 0, 1, 1), kind: "bedroom" }],
    })
    expect(problemsOf(inn)).toEqual([
      'Room "den", wall 1: it is on the floor of room "hall"',
      'Room "den", floor 1: it is on a wall of room "hall"',
      'Room "attic": its size must be above zero',
    ])
  })

  it("turns sizes and walls from tiles into units", () => {
    const maps = buildMaps({
      hall: room({ walls: [box(1, 2, 3, 0.5)] }),
      attic: room({ at: { x: 20, y: 0 }, width: 1.1 }),
    })
    expect(maps.hall).toMatchObject({
      width: 32000,
      height: 16000,
      walls: [{ x: 3200, y: 6400, width: 9600, height: 1600 }],
    })
    expect(maps.attic).toMatchObject({ width: 3520, walls: [] })
  })

  it("turns furniture and floors into units, keeping their kind", () => {
    const { hall } = buildMaps({
      hall: room({
        furniture: [{ ...box(1, 2, 1, 0.5), kind: "vase" }],
        floors: [{ ...box(0, 1, 2, 3), kind: "bathroom" }],
      }),
    })
    expect(hall.furniture).toEqual([
      { x: 3200, y: 6400, width: 3200, height: 1600, kind: "vase" },
    ])
    expect(hall.floors).toEqual([
      { x: 0, y: 3200, width: 6400, height: 9600, kind: "bathroom" },
    ])
  })

  it("turns windows and lamps into units, but not how high they are", () => {
    const { hall } = buildMaps({
      hall: room({
        windows: [{ x: 2.5, y: 1, facing: "south", width: 1.25, sill: 0.9 }],
        lamps: [{ x: 0, y: 2, facing: "east", kind: "bedside" }],
      }),
    })
    expect(hall.windows).toEqual([
      { x: 8000, y: 3200, facing: "south", width: 4000, sill: 0.9 },
    ])
    expect(hall.lamps).toEqual([
      { x: 0, y: 6400, facing: "east", kind: "bedside" },
    ])
  })

  it("turns scenery into units, and needs none", () => {
    const { hall, attic } = buildMaps({
      attic: room({ at: { x: 20, y: 0 } }),
      hall: room({
        scenery: {
          rugs: [{ ...box(1, 2, 3, 0.5), kind: "runner" }],
          standing: [{ ...box(4, 1, 1, 1), kind: "trunk" }],
          hanging: [{ x: 2.5, y: 1, facing: "south", width: 0.5, kind: "map" }],
          onTop: [{ x: 4.5, y: 1.5, kind: "flowers" }],
        },
      }),
    })
    expect(hall.scenery).toEqual({
      rugs: [{ x: 3200, y: 6400, width: 9600, height: 1600, kind: "runner" }],
      standing: [
        { x: 12800, y: 3200, width: 3200, height: 3200, kind: "trunk" },
      ],
      hanging: [
        { x: 8000, y: 3200, facing: "south", width: 1600, kind: "map" },
      ],
      onTop: [{ x: 14400, y: 4800, kind: "flowers" }],
    })
    expect(attic.scenery).toEqual({
      ...{ rugs: [], standing: [], hanging: [], onTop: [] },
    })
  })

  it("turns markers and doors into units", () => {
    const { hall, attic } = buildMaps({
      hall: room({
        markers: { ladder: { x: 4, y: 2.5 } },
        doors: [{ ...box(4, 1, 2, 1), to: { room: "attic", marker: "hatch" } }],
      }),
      attic: room({ at: { x: 20, y: 0 }, markers: { hatch: { x: 0, y: 1 } } }),
    })
    expect(hall.markers).toEqual({ ladder: { x: 12800, y: 8000 } })
    expect(hall.doors).toEqual([
      {
        x: 12800,
        y: 3200,
        width: 6400,
        height: 3200,
        to: { room: "attic", marker: "hatch" },
        // Named by both rooms, the same from either side
        id: "attic/hall",
      },
    ])
    expect(attic.markers).toEqual({ hatch: { x: DEN, y: 3200 } })
    expect(attic.doors).toEqual([])
  })

  it("turns fixtures into units, with their work in whole steps", () => {
    const { fixtures } = buildMaps({
      hall: room({
        fixtures: [
          {
            ...box(1, 1, 2, 2),
            id: "bed",
            type: "bed",
            seconds: 4,
            startsDone: true,
          },
          {
            ...box(5, 1, 2, 1),
            id: "cot",
            type: "bed",
            seconds: 0.51,
            startsDone: false,
          },
        ],
      }),
    }).hall
    expect(fixtures).toEqual([
      {
        x: 3200,
        y: 3200,
        width: 6400,
        height: 6400,
        id: "bed",
        type: "bed",
        workSteps: 80,
        startsDone: true,
      },
      {
        x: 16000,
        y: 3200,
        width: 6400,
        height: 3200,
        id: "cot",
        type: "bed",
        workSteps: 10,
        startsDone: false,
      },
    ])
  })

  it("turns what lies on the floor into units, and needs none", () => {
    const { den, hall } = buildMaps({
      den: room({
        at: { x: 20, y: 0 },
        litter: [{ ...box(2, 1, 0.5, 1), id: "cup", kind: "tray" }],
      }),
      hall: room(),
    })
    expect(den.litter).toEqual([
      { ...box(DEN + 6400, 3200, 1600, 3200), id: "cup", kind: "tray" },
    ])
    expect(hall.litter).toEqual([])
  })

  it("turns a bin into units, which stands among the furniture, and needs none", () => {
    const { den, hall } = buildMaps({
      den: room({
        at: { x: 20, y: 0 },
        bin: { ...box(2, 1, 1, 1), startsWith: 1 },
      }),
      hall: room(),
    })
    const units = box(DEN + 6400, 3200, 3200, 3200)
    expect(den.bin).toEqual({ ...units, startsWith: 1 })
    // So it blocks walking, as the rest does.
    expect(den.furniture).toEqual([{ ...units, kind: "bin" }])
    expect(hall.bin).toBeUndefined()
  })

  it("turns a big bin into units, which stands among the furniture, and needs none", () => {
    const { den, hall } = buildMaps({
      den: room({ at: { x: 20, y: 0 }, dumpster: box(2, 1, 2, 1) }),
      hall: room(),
    })
    const units = box(DEN + 6400, 3200, 6400, 3200)
    expect(den.dumpster).toEqual(units)
    expect(den.furniture).toEqual([{ ...units, kind: "dumpster" }])
    expect(hall.dumpster).toBeUndefined()
  })

  it("turns a can for bags into units, which stands among the furniture, and needs none", () => {
    const { den, hall } = buildMaps({
      den: room({ at: { x: 20, y: 0 }, can: box(2, 1, 1, 1) }),
      hall: room(),
    })
    const units = box(DEN + 6400, 3200, 3200, 3200)
    expect(den.can).toEqual(units)
    expect(den.furniture).toEqual([{ ...units, kind: "can" }])
    expect(hall.can).toBeUndefined()
  })

  it("turns a towel rail into units, which stands among the furniture, and needs none", () => {
    const { den, hall } = buildMaps({
      den: room({ at: { x: 20, y: 0 }, rail: box(2, 1, 1, 1) }),
      hall: room(),
    })
    const units = box(DEN + 6400, 3200, 3200, 3200)
    expect(den.rail).toEqual(units)
    expect(den.furniture).toEqual([{ ...units, kind: "rail" }])
    expect(hall.rail).toBeUndefined()
  })

  it("follows the numbers it is given", () => {
    const world = buildWorld(smallInn(), {
      ...CONFIG,
      unitsPerTile: 10,
      stepsPerSecond: 2,
      playerSpeed: 1,
      playerHalfSize: 5,
    })
    expect(world.playerStarts[0]).toEqual({ x: 40, y: 20 })
    expect(world.rooms.den).toMatchObject({ width: 100, height: 50 })
    expect(world.rooms.den.fixtures[0]).toMatchObject({ x: 270, workSteps: 8 })
    expect(world.guestRooms.den.keySlot).toMatchObject({ x: 80, width: 5 })
  })

  it("finds each guest room's places and key slot", () => {
    expect(buildWorld(smallInn()).guestRooms).toEqual({
      den: {
        hallwayEntrance: { x: 12800, y: 6400 },
        interiorEntrance: { x: DEN + 3200, y: 6400 },
        guestDestination: { x: DEN + 16000, y: 9600 },
        keySlot: {
          room: "hall",
          label: "1",
          x: 25600,
          y: 1600,
          width: 1600,
          height: 1600,
        },
      },
    })
  })

  it("finds where one sits down at the desk of a guest room, if it has one", () => {
    const inn = smallInn()
    expect(buildWorld(inn).guestRooms.den).not.toHaveProperty("atDesk")
    inn.guestRooms.den.atDesk = "middle"
    const { guestRooms, rooms } = buildWorld(inn)
    expect(guestRooms.den.atDesk).toEqual(rooms.den.markers.middle)
    inn.guestRooms.den.atDesk = "nowhere"
    expect(problemsOf(inn)).toEqual([
      'Guest room "den", at the desk: room "den" has no marker "nowhere"',
    ])
  })

  it("finds where players start", () => {
    expect(buildWorld(smallInn()).playerStarts).toEqual([
      { x: 12800, y: 6400 },
      { x: DEN + 16000, y: 9600 },
    ])
  })

  it("puts the phone in its room, and reports one in no room or of no size", () => {
    expect(buildWorld(smallInn())).not.toHaveProperty("phone")
    const withPhone = (area: Rect, room = "den") => ({
      ...smallInn(),
      phone: { ...area, room },
    })
    expect(buildWorld(withPhone(box(3, 3, 1, 1))).phone).toEqual(
      box(DEN + 9600, 9600, 3200, 3200),
    )
    expect(problemsOf(withPhone(box(3, 3, 1, 1), "attic"))).toHaveLength(1)
    expect(problemsOf(withPhone(box(3, 3, 0, 1)))).toHaveLength(1)
  })

  it("puts the fuse box in its room, and reports one in no room or of no size", () => {
    expect(buildWorld(smallInn())).not.toHaveProperty("fuseBox")
    const withBox = (area: Rect, room = "den") => ({
      ...smallInn(),
      fuseBox: { ...area, room },
    })
    expect(buildWorld(withBox(box(3, 0, 1, 1))).fuseBox).toEqual(
      box(DEN + 9600, 0, 3200, 3200),
    )
    expect(problemsOf(withBox(box(3, 0, 1, 1), "attic"))).toHaveLength(1)
    expect(problemsOf(withBox(box(3, 0, 0, 1)))).toHaveLength(1)
  })

  it("puts the sign out front and its switch in their rooms, and reports either in none or of no size", () => {
    expect(buildWorld(smallInn())).not.toHaveProperty("vacancy")
    const withSign = (area: Rect, room = "den") => ({
      ...smallInn(),
      vacancy: {
        sign: { ...box(1, 0, 1, 1), room: "den" },
        switch: { ...area, room },
      },
    })
    expect(buildWorld(withSign(box(3, 0, 1, 1))).vacancy).toEqual({
      sign: box(DEN + 3200, 0, 3200, 3200),
      switch: box(DEN + 9600, 0, 3200, 3200),
    })
    expect(problemsOf(withSign(box(3, 0, 1, 1), "attic"))).toHaveLength(1)
    expect(problemsOf(withSign(box(3, 0, 0, 1)))).toHaveLength(1)
  })

  it("reports an inn where nobody can start", () => {
    expect(problemsOf({ ...smallInn(), playerStarts: [] })).toEqual([
      "There is no place for players to start",
    ])
  })

  it("puts a mouse in its guest room, and reports one that can't be", () => {
    const inn = smallInn()
    expect(buildWorld(inn).guestRooms.den).not.toHaveProperty("mouse")
    inn.guestRooms.den.mouse = { before: "den" }
    expect(buildWorld(inn).guestRooms.den.mouse).toEqual({ before: "den" })
    inn.guestRooms.den.mouse = { before: "hall" }
    expect(problemsOf(inn)).toEqual([
      'Guest room "den", mouse: there is no guest room "hall"',
    ])
  })

  it("finds the desk", () => {
    const inn = smallInn()
    inn.desk = { room: "den", marker: "middle" }
    expect(buildWorld(inn).desk).toEqual({ x: DEN + 16000, y: 9600 })
  })

  it("finds the two sides of the counter, if there is one", () => {
    const inn = smallInn()
    expect(buildWorld(inn).counter).toBeUndefined()
    inn.counter = {
      room: "hall",
      ...{ behind: box(1, 1, 4, 1), front: box(1, 3, 4, 1.5) },
    }
    expect(buildWorld(inn).counter).toEqual({
      room: "hall",
      behind: box(3200, 3200, 12800, 3200),
      front: box(3200, 9600, 12800, 4800),
    })
    inn.counter = {
      room: "lobby",
      ...{ behind: box(1, 1, 0, 1), front: box(1, 3, 4, -1) },
    }
    expect(problemsOf(inn)).toEqual([
      'Counter: there is no room "lobby"',
      "Counter, behind it: its size must be above zero",
      "Counter, in front of it: its size must be above zero",
    ])
  })

  it("reports every missing place together, naming the room and the thing", () => {
    const inn = smallInn()
    inn.rooms.hall.doors = [
      { ...box(0, 1, 2, 1), to: { room: "den", marker: "inside" } },
      { ...box(4, 1, 2, 1), to: { room: "cellar", marker: "a" } },
      { ...box(8, 1, 2, 1), to: { room: "den", marker: "toString" } },
    ]
    inn.playerStarts[1].marker = "porch"
    inn.desk.marker = "counter"
    inn.guestRooms.den.hallwayEntrance.marker = "nowhere"
    inn.guestRooms.den.interiorEntrance = "gone"
    inn.guestRooms.den.keySlot.room = "lobby"
    inn.guestRooms.attic = {
      ...smallInn().guestRooms.den,
      guestDestination: "bed",
    }
    expect(problemsOf(inn)).toEqual([
      'Room "hall", door 2: there is no room "cellar"',
      'Room "hall", door 3: room "den" has no marker "toString"',
      'Player start 2: room "den" has no marker "porch"',
      'Desk: room "hall" has no marker "counter"',
      'Guest room "den", hallway entrance: room "hall" has no marker "nowhere"',
      'Guest room "den", interior entrance: room "den" has no marker "gone"',
      'Guest room "den", key slot: there is no room "lobby"',
      'Guest room "attic", interior entrance: there is no room "attic"',
      'Guest room "attic", guest destination: there is no room "attic"',
    ])
  })

  it("reports every size and time that isn't above zero", () => {
    const inn = smallInn()
    inn.rooms.hall.width = 0
    inn.rooms.hall.walls = [box(1, 1, 1, 1), box(1, 1, -1, 1)]
    inn.rooms.hall.furniture = [{ ...box(1, 1, 0, 1), kind: "vase" }]
    inn.rooms.hall.floors = [{ ...box(1, 1, 1, 0), kind: "hallway" }]
    inn.rooms.hall.doors[0].height = 0
    inn.rooms.den.height = NaN
    inn.rooms.den.fixtures[0].width = 0.0001
    inn.rooms.den.fixtures[0].seconds = 0.01
    inn.guestRooms.den.keySlot.height = -1
    expect(problemsOf(inn)).toEqual([
      'Room "hall": its size must be above zero',
      'Room "hall", wall 2: its size must be above zero',
      'Room "hall", furniture 1: its size must be above zero',
      'Room "hall", floor 1: its size must be above zero',
      'Room "hall", door 1: its size must be above zero',
      'Room "den": its size must be above zero',
      'Room "den", fixture "bed": its size must be above zero',
      'Room "den", fixture "bed": its work must take at least one step',
      'Guest room "den", key slot: its size must be above zero',
    ])
  })

  it("reports a fixture id used twice, in one room or in two", () => {
    const inn = smallInn()
    const [bed] = inn.rooms.den.fixtures
    inn.rooms.hall.fixtures = [bed]
    inn.rooms.den.fixtures = [bed, { ...bed, id: "cot" }, bed]
    expect(problemsOf(inn)).toEqual([
      'Room "den", fixture "bed": its id is already used in room "hall"',
      'Room "den", fixture "bed": its id is already used in room "den"',
    ])
  })

  it("reports every marker, door and fixture outside its room", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    const { to } = hall.doors[0]
    hall.markers.corner = { x: 10, y: 5 }
    hall.markers.left = { x: -0.1, y: 1 }
    hall.markers.below = { x: 1, y: 5.1 }
    hall.markers.lost = { x: 1, y: NaN }
    hall.doors = [
      { ...box(8, 4, 2, 1), to },
      { ...box(9, 1, 2, 1), to },
      { ...box(1, NaN, 2, 1), to },
    ]
    const [bed] = den.fixtures
    den.fixtures = [
      { ...bed, x: 8.1 },
      { ...bed, id: "cot", y: -1 },
      { ...bed, id: "crib", x: NaN },
    ]
    expect(problemsOf(inn)).toEqual([
      'Room "hall", marker "left": it is outside the room',
      'Room "hall", marker "below": it is outside the room',
      'Room "hall", marker "lost": it is outside the room',
      'Room "hall", door 2: it is outside the room',
      'Room "hall", door 3: it is outside the room',
      'Room "den", fixture "bed": it is outside the room',
      'Room "den", fixture "cot": it is outside the room',
      'Room "den", fixture "crib": it is outside the room',
    ])
  })

  it("reports litter like that too, by the same names as fixtures", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    const cup = { ...box(1, 1, 1, 1), id: "cup", kind: "tray" } as const
    hall.litter = [cup, { ...cup, id: "bed" }, { ...cup, id: "lid", width: 0 }]
    const landsAt = [
      { x: 1, y: 1 },
      { x: 9.1, y: 1 },
    ]
    den.litter = [
      ...[cup, { ...cup, id: "mug", x: 9.1 }],
      { ...cup, id: "jug", landsAt },
    ]
    expect(problemsOf(inn)).toEqual([
      'Room "hall", litter "lid": its size must be above zero',
      'Room "den", fixture "bed": its id is already used in room "hall"',
      'Room "den", litter "cup": its id is already used in room "hall"',
      'Room "den", litter "mug": it is outside the room',
      'Room "den", litter "jug", place 2: it is outside the room',
    ])
  })

  it("reports a bin outside its room, of no size, or fuller than it can be", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    hall.bin = { ...box(9.5, 1, 1, 1), startsWith: 0 }
    den.bin = { ...box(4, 4, 0, 1), startsWith: CONFIG.binHolds + 1 }
    expect(problemsOf(inn)).toEqual([
      'Room "hall", bin: it is outside the room',
      'Room "den", bin: its size must be above zero',
      `Room "den", bin: it can't start with more than ${CONFIG.binHolds} in it`,
    ])
    den.bin = { ...box(4, 4, 1, 1), startsWith: -1 }
    hall.bin = { ...box(8, 4, 1, 1), startsWith: 0.5 }
    expect(problemsOf(inn)).toEqual([
      'Room "hall", bin: it must start with a whole number in it',
      'Room "den", bin: it must start with a whole number in it',
    ])
  })

  it("reports sleepers who check out before the game starts, or in the middle of a day", () => {
    const inn = smallInn()
    const checkingOut = (checksOut: number, cameOn = -1) => ({
      personality: "ordinary" as const,
      ...{ cameOn, checksOut },
    })
    inn.guestRooms.den.sleepers = [checkingOut(1), checkingOut(0)]
    expect(problemsOf(inn)).toEqual([])
    inn.guestRooms.den.sleepers = [checkingOut(1), checkingOut(-1, -2)]
    const problem =
      'Guest room "den", sleeper 2: their day to check out must be a whole number, and not below zero'
    expect(problemsOf(inn)).toEqual([problem])
    inn.guestRooms.den.sleepers = [checkingOut(1), checkingOut(1.5)]
    expect(problemsOf(inn)).toEqual([problem])
    for (const cameOn of [0, -0.5]) {
      inn.guestRooms.den.sleepers = [checkingOut(1), checkingOut(1, cameOn)]
      expect(problemsOf(inn)).toEqual([
        'Guest room "den", sleeper 2: the day they came must be a whole number below zero',
      ])
    }
  })

  it("reports a big bin outside its room, or of no size", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    hall.dumpster = box(9.5, 1, 1, 1)
    den.dumpster = box(4, 4, 0, 1)
    expect(problemsOf(inn)).toEqual([
      'Room "hall", big bin: it is outside the room',
      'Room "den", big bin: its size must be above zero',
    ])
  })

  it("reports a can for bags outside its room, or of no size", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    hall.can = box(9.5, 1, 1, 1)
    den.can = box(4, 4, 0, 1)
    expect(problemsOf(inn)).toEqual([
      'Room "hall", can for bags: it is outside the room',
      'Room "den", can for bags: its size must be above zero',
    ])
  })

  it("reports a towel rail outside its room, or of no size, and a bathroom with none", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    hall.rail = box(9.5, 1, 1, 1)
    den.rail = box(4, 4, 0, 1)
    inn.guestRooms.den.bathroom = "cellar"
    inn.guestRooms.attic = { ...inn.guestRooms.den, bathroom: "hall" }
    inn.rooms.attic = { ...den, rail: undefined }
    inn.guestRooms.loft = { ...inn.guestRooms.den, bathroom: "attic" }
    expect(problemsOf(inn)).toEqual(
      expect.arrayContaining([
        'Room "hall", towel rail: it is outside the room',
        'Room "den", towel rail: its size must be above zero',
        'Guest room "den", bathroom: there is no room "cellar"',
        'Guest room "loft", bathroom: room "attic" has no towel rail',
      ]),
    )
  })

  it("reports every marker where a body would be stuck", () => {
    const inn = smallInn()
    const { hall, den } = inn.rooms
    // A body reaches half a tile each way, and touching counts as stuck.
    hall.walls = [box(6, 0, 1, 5)]
    hall.markers.touching = { x: 5.5, y: 2 }
    hall.markers.near = { x: 5.49, y: 2 }
    hall.markers.inWall = { x: 6.5, y: 2 }
    den.markers.onBed = { x: 8, y: 2 }
    expect(problemsOf(inn)).toEqual([
      'Room "hall", marker "touching": a player there would be stuck',
      'Room "hall", marker "inWall": a player there would be stuck',
      'Room "den", marker "onBed": a player there would be stuck',
    ])
  })
})

/**
 * A hall below a den, the door of each in the wall between them. A press opens
 * the one door, which is in both rooms.
 */
const denOverHall = (): Draft<InnPlan> => {
  const inn = smallInn()
  inn.rooms.den = room({
    ...{ at: { x: 0, y: 0 }, height: 6 },
    walls: [box(0, 5, 10, 1)],
    floors: [{ ...box(0, 0, 10, 5), kind: "bedroom" }],
    markers: { inside: { x: 5, y: 2 }, middle: { x: 2, y: 2 } },
    doors: [
      {
        ...box(4, 4, 2, 1),
        ...{ facing: "north", to: { room: "hall", marker: "outside" } },
      },
    ],
  })
  inn.rooms.hall = room({
    ...{ at: { x: 0, y: 5 }, height: 5 },
    walls: [box(0, 0, 10, 1)],
    floors: [{ ...box(0, 1, 10, 4), kind: "hallway" }],
    markers: { outside: { x: 5, y: 3 } },
    doors: [{ ...box(4, 1, 2, 1), to: { room: "den", marker: "inside" } }],
  })
  inn.guestRooms.den.keySlot = {
    ...box(8, 1.5, 0.5, 0.5),
    room: "hall",
    label: "1",
  }
  return inn
}

describe("the doorway of a door", () => {
  it("is the gap in the wall between it and the door it leads to", () => {
    const { den, hall } = buildWorld(denOverHall()).rooms
    const doorway = { x: 12800, y: 16000, width: 6400, height: 3200 }
    expect(den.doors[0]).toMatchObject({ id: "den/hall", doorway })
    expect(hall.doors[0]).toMatchObject({ id: "den/hall", doorway })
  })

  it("is none where the two doors don't meet", () => {
    const { den, hall } = buildWorld(smallInn()).rooms
    expect(den.doors[0].doorway).toBeUndefined()
    expect(hall.doors[0].doorway).toBeUndefined()
  })

  it("is in the room on each side of its middle", () => {
    const world = buildWorld(denOverHall())
    const at = (y: number) => roomAt(world, { x: 16000, y: y * 3200 })
    expect([at(5), at(5.49), at(5.5), at(5.99)]).toEqual([
      ...["den", "den", "hall", "hall"],
    ])
  })
})

describe("the room of a place", () => {
  const inn = smallInn()
  inn.rooms.hall.floors = [{ ...box(1, 1, 8, 3), kind: "hallway" }]
  inn.rooms.den.floors = [{ ...box(1, 1, 8, 3), kind: "bedroom" }]
  const world = buildWorld(inn)

  it("is the one whose floor it is on", () => {
    expect(roomAt(world, { x: 3200, y: 3200 })).toBe("hall")
    expect(roomAt(world, { x: DEN + 28800, y: 12800 })).toBe("den")
  })

  it("is the one it is in, off every floor", () => {
    expect(roomAt(world, { x: 0, y: 0 })).toBe("hall")
    expect(roomAt(world, { x: DEN + 31999, y: 15999 })).toBe("den")
  })

  it("is none outside every room", () => {
    for (const place of [
      { x: 32000, y: 0 },
      { x: 3200, y: 16000 },
      { x: -1, y: 3200 },
    ]) {
      expect(findRoom(world, place)).toBeUndefined()
      expect(() => roomAt(world, place)).toThrow(/is in no room/)
    }
  })
})
