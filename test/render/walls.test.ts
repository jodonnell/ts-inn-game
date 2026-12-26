import { describe, expect, it } from "vitest"
import { toSpace } from "@/src/shared/render/space"
import { WALL_HEIGHT, WALL_THICKNESS } from "@/src/render/view"
import { areaOf, middleOf, overlap, withoutAll } from "@/src/render/areas"
import { HIDDEN_PER_HEIGHT } from "@/src/shared/render/camera"
import { BIN_RIM, BIN_TOP } from "@/src/render/bins"
import type { Area } from "@/src/shared/render/shapes"
import {
  DOOR,
  drawnWalls,
  LOW_WALL_HEIGHT,
  sharedWalls,
  wallFaces,
  wallPieces,
} from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { SIZED_INNS } from "../sizedInns"

const { hallway, "room-3": bedroom } = innWorld.rooms
const rooms = Object.entries(innWorld.rooms)
/** The hallway's corner in the inn, in tiles. */
const hall = {
  x: hallway.x / CONFIG.unitsPerTile,
  z: hallway.y / CONFIG.unitsPerTile,
}
/** Where the hallway's right wall is, in tiles from its corner. */
const end = hallway.width / CONFIG.unitsPerTile - 1

describe("the walls of the street", () => {
  it("are low all round, as it is outside", () => {
    const walls = drawnWalls(innWorld.rooms.street)
    expect(walls.length).toBeGreaterThan(0)
    for (const { height, kind } of walls) {
      expect([height, kind]).toEqual([LOW_WALL_HEIGHT, "street"])
    }
  })

  it("leave the lobby's back wall tall, with the front door in it", () => {
    const { lobby } = innWorld.rooms
    const door = areaOf(lobby.frontDoor!, CONFIG)
    const back = drawnWalls(lobby).find(
      ({ area }) => area.z + area.depth === door.z && area.x <= door.x,
    )
    expect(back?.height).toBe(WALL_HEIGHT)
  })
})

describe("the faces of walls that one sees", () => {
  it("are those at the back of the hallway, up to its corner", () => {
    const faces = wallFaces(hallway)
    expect(faces).toHaveLength(2)
    const [north, west] = ["south", "east"].map((facing) =>
      faces.find((face) => face.facing === facing)!,
    )
    expect(north).toMatchObject({ wall: hall.z + 6, height: WALL_HEIGHT })
    expect(west).toMatchObject({ wall: hall.x + 1, height: WALL_HEIGHT })
    for (const [face, from, to] of [
      [north, hall.x + 1, hall.x + end],
      [west, hall.z + 6, hall.z + 10],
    ] as const) {
      expect(face.kind).toBe("hallway")
      expect(face.from).toBeLessThanOrEqual(from)
      expect(face.to).toBeGreaterThanOrEqual(to)
    }
  })

  it("stop short of the outside of the walls in front", () => {
    // Or their panels would come out of it.
    const faces = wallFaces(hallway)
    const ends = {
      south: hall.x + end + WALL_THICKNESS,
      east: hall.z + 10 + WALL_THICKNESS,
    }
    for (const { facing, to } of faces)
      expect(to).toBeLessThan(ends[facing] - 0.03)
  })

  it("have a tall one on the left of the bedroom, with its bathroom's door", () => {
    const tiles = (units: number) => units / CONFIG.unitsPerTile
    const [floor] = bedroom.floors
    const left = wallFaces(bedroom).filter(({ facing }) => facing === "east")
    expect(left).toHaveLength(1)
    expect(left[0]).toMatchObject({
      ...{ wall: tiles(floor.x), height: WALL_HEIGHT, kind: "bedroom" },
    })
    const door = bedroom.doors.find(({ to }) => to.room.endsWith("bathroom"))!
    const middle = tiles(door.y + door.height / 2)
    expect(
      left[0].doors.some(({ from, to }) => from < middle && middle < to),
    ).toBe(true)
  })

  it.each(rooms)("have every window, lamp and door of %s on one", (_, room) => {
    const faces = wallFaces(room)
    // A street lamp stands on a post of its own.
    const onWalls = room.lamps.filter(({ kind }) => kind !== "street")
    for (const { facing, ...at } of [...room.windows, ...onWalls]) {
      const { x, z } = toSpace(at)
      const [wall, along] = facing === "south" ? [z, x] : [x, z]
      const on = faces.filter(
        (face) =>
          face.facing === facing &&
          face.wall === wall &&
          face.from < along &&
          face.to > along,
      )
      expect(on).toHaveLength(1)
      expect(on[0].height).toBe(WALL_HEIGHT)
    }
    const gaps = faces.flatMap((face) => face.doors)
    // One sees nothing of the walls on the right and in front.
    const doors = room.doors.filter(
      ({ facing }) => facing !== "west" && facing !== "north",
    )
    expect(gaps).toHaveLength(doors.length)
    for (const { facing, ...door } of doors) {
      const { x, z } = toSpace(door)
      const middle = facing === "east" ? z + 1 : x + 1
      const gap = gaps.find(({ from, to }) => from < middle && to > middle)!
      expect((gap.from + gap.to) / 2).toBeCloseTo(middle)
      expect(gap.to - gap.from).toBeGreaterThan(1.5)
      expect(gap.to - gap.from).toBeLessThan(1.8)
    }
  })
})

describe("a door in a side wall", () => {
  const { unitsPerTile } = CONFIG
  const zone = (x: number) => ({
    ...{ x: hallway.x + x * unitsPerTile, y: hallway.y + 7 * unitsPerTile },
    ...{ width: unitsPerTile, height: 2 * unitsPerTile },
    to: { room: "room-3", marker: "entrance" },
    id: "hallway/room-3",
  })
  const half = DOOR.width / 2 + DOOR.frame

  it("leaves its place free on the left wall", () => {
    const left = {
      ...hallway,
      doors: [{ ...zone(1), facing: "east" }],
    } as const
    const faces = wallFaces(left)
    const west = faces.find(({ facing }) => facing === "east")!
    expect(west.doors).toHaveLength(1)
    expect(west.doors[0].from).toBeCloseTo(hall.z + 8 - half)
    expect(west.doors[0].to).toBeCloseTo(hall.z + 8 + half)
    expect(faces.find(({ facing }) => facing === "south")!.doors).toEqual([])
  })

  it("opens the low wall on the right, and nothing more of it", () => {
    const sidesOf = (room: typeof hallway) =>
      drawnWalls(room)
        .filter(
          ({ area }) => area.x === hall.x + end && area.depth > area.width,
        )
        .map(({ area, height }) => [area.z, area.z + area.depth, height])
    const [[from, to]] = sidesOf({ ...hallway, doors: [] })
    const right = {
      ...hallway,
      doors: [{ ...zone(end - 1), facing: "west" }],
    } as const
    expect(sidesOf(right)).toEqual([
      [from, expect.closeTo(hall.z + 8 - half), LOW_WALL_HEIGHT],
      [expect.closeTo(hall.z + 8 + half), expect.closeTo(to), LOW_WALL_HEIGHT],
    ])
    // Nobody sees the side of it that faces into the room.
    expect(wallFaces(right).flatMap(({ doors }) => doors)).toEqual([])
  })
})

describe("a door in a front wall", () => {
  const { unitsPerTile } = CONFIG
  const half = DOOR.width / 2 + DOOR.frame
  const front = {
    ...hallway,
    doors: [
      {
        ...{ x: hallway.x + 3 * unitsPerTile, y: hallway.y + 9 * unitsPerTile },
        ...{ width: 2 * unitsPerTile, height: unitsPerTile },
        ...{
          facing: "north" as const,
          to: { room: "room-3", marker: "entrance" },
          id: "hallway/room-3",
        },
      },
    ],
  } as const

  it("opens the low wall at the front, and nothing more of it", () => {
    const partsOf = (room: typeof hallway) =>
      drawnWalls(room)
        .filter(({ area }) => area.z === hall.z + 10 && area.width > area.depth)
        .map(({ area, height }) => [area.x, area.x + area.width, height])
    const [[from, to]] = partsOf({ ...hallway, doors: [] })
    expect(partsOf(front)).toEqual([
      [from, expect.closeTo(hall.x + 4 - half), LOW_WALL_HEIGHT],
      [expect.closeTo(hall.x + 4 + half), expect.closeTo(to), LOW_WALL_HEIGHT],
    ])
    // Nobody sees the side of it that faces into the room.
    expect(wallFaces(front).flatMap(({ doors }) => doors)).toEqual([])
  })

  it.each(
    rooms.filter(([, { doors }]) =>
      doors.some(({ facing }) => facing === "north"),
    ),
  )("opens the low wall at the front of %s for its doorway", (_, room) => {
    for (const door of room.doors.filter(({ facing }) => facing === "north")) {
      const { x } = toSpace(door)
      // The front wall is just past the door's tile.
      const { z } = toSpace({ x: door.x, y: door.y + door.height })
      const low = drawnWalls(room).filter(
        ({ area, height }) =>
          area.z === z && area.width > area.depth && height === LOW_WALL_HEIGHT,
      )
      const ends = low.map(({ area }) => [area.x, area.x + area.width])
      expect(ends).toContainEqual([
        expect.anything(),
        expect.closeTo(x + 1 - half),
      ])
      expect(ends).toContainEqual([
        expect.closeTo(x + 1 + half),
        expect.anything(),
      ])
      for (const [from, to] of ends) {
        expect(to <= x + 1 - half + 1e-9 || from >= x + 1 + half - 1e-9).toBe(
          true,
        )
      }
    }
  })
})

describe("the wall between two rooms that a door joins", () => {
  /** What is drawn of the walls of a room and the room beyond its open door. */
  const drawnThrough = (map: string, id: string) => {
    const own = wallPieces(innWorld.rooms[map], sharedWalls(innWorld, map))
    const { to } = innWorld.rooms[map].doors.find((door) => door.id === id)!
    const beyond = wallPieces(
      innWorld.rooms[to.room],
      sharedWalls(innWorld, to.room),
    )
    const thinOf = ({ thin }: typeof own) =>
      Object.entries(thin).flatMap(([other, walls]) =>
        other === id ? [] : walls,
      )
    return {
      own,
      walls: [
        ...[...own.plain, ...own.thick[id], ...thinOf(own)],
        ...[...beyond.plain, ...thinOf(beyond)],
      ],
    }
  }
  const doors = rooms.flatMap(([map, { doors }]) =>
    doors.map(({ id }) => [map, id] as const),
  )

  it.each(doors)("is drawn once, from %s through %s", (map, id) => {
    const { walls } = drawnThrough(map, id)
    walls.forEach(({ area }, i) => {
      for (const other of walls.slice(i + 1)) {
        expect(overlap(area, other.area), JSON.stringify(area)).toBeNull()
      }
    })
  })

  it.each(doors)(
    "has no hole in it but the doorway, from %s through %s",
    (map, id) => {
      const { walls } = drawnThrough(map, id)
      const [{ areas }] = sharedWalls(innWorld, map).filter(
        (shared) => shared.id === id,
      )
      const door = innWorld.rooms[map].doors.find((each) => each.id === id)!
      const doorway = areaOf(door.doorway!, CONFIG)
      const isCovered = (spot: Area) =>
        walls.some(({ area }) => overlap(area, spot))
      for (const area of areas) {
        for (let i = 0.05; i < area.width; i += 0.1) {
          for (let j = 0.05; j < area.depth; j += 0.1) {
            const spot = {
              x: area.x + i,
              z: area.z + j,
              width: 0.01,
              depth: 0.01,
            }
            if (overlap(spot, doorway)) continue
            expect(isCovered(spot), JSON.stringify(spot)).toBe(true)
          }
        }
      }
    },
  )

  it("is as low as one's own wall where that is low, and tall where it is", () => {
    const heights = (map: string, id: string) => [
      ...new Set(
        drawnThrough(map, id).own.thick[id].map(({ height }) => height),
      ),
    ]
    expect(heights("room-3", "hallway/room-3")).toEqual([LOW_WALL_HEIGHT])
    expect(heights("hallway", "hallway/room-3")).toContain(WALL_HEIGHT)
    expect(heights("hallway", "hallway/lobby")).toEqual([LOW_WALL_HEIGHT])
    expect(heights("lobby", "hallway/lobby")).toContain(WALL_HEIGHT)
  })

  it("has a doorway through it as tall as the door, under a lintel", () => {
    const { own } = drawnThrough("hallway", "hallway/room-3")
    const door = hallway.doors.find(({ id }) => id === "hallway/room-3")!
    const middle = (door.x + door.width / 2) / CONFIG.unitsPerTile
    const over = own.thick["hallway/room-3"].filter(
      ({ area }) => area.x < middle && area.x + area.width > middle,
    )
    expect(over).toHaveLength(1)
    expect(over[0].bottom).toBeCloseTo(DOOR.height)
    expect(over[0].area.width).toBeCloseTo(DOOR.width)
  })
})

describe.each(SIZED_INNS)("the bins of the guest rooms with %s", (_, world) => {
  it.each(Object.keys(world.guestRooms))(
    "has no wall hide that of %s, with its doors open or shut",
    (map) => {
      const room = world.rooms[map]
      const { x, z } = middleOf(areaOf(room.bin!, CONFIG))
      const beyond = room.doors.map(({ to }) => world.rooms[to.room])
      const shared = sharedWalls(world, map).flatMap(({ areas }) => areas)
      // This room's own wall is drawn where it shares one with the room beyond.
      const walls = [
        ...drawnWalls(room),
        ...beyond.flatMap((each) =>
          drawnWalls(each).flatMap((wall) =>
            withoutAll([wall.area], shared).map((area) => ({ ...wall, area })),
          ),
        ),
      ]
      // Its foot, and its rim as far to the left and the right as one sees it
      const aside = BIN_TOP * Math.SQRT1_2
      const spots = [
        { x, y: 0, z },
        { x: x - aside, y: BIN_RIM, z: z + aside },
        { x: x + aside, y: BIN_RIM, z: z - aside },
      ]
      // On the way to the camera: as far east as south
      const hiding = walls.filter(({ area, height }) =>
        spots.some(({ x, y, z }) => {
          const from = Math.max(0, area.x - x, area.z - z)
          const to = Math.min(area.x + area.width - x, area.z + area.depth - z)
          return from < to && y + from / HIDDEN_PER_HEIGHT < height
        }),
      )
      expect(hiding).toEqual([])
    },
  )
})
