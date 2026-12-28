import { describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  Raycaster,
  Vector3,
  type Group,
} from "three"
import { createCamera } from "@/src/shared/render/camera"
import { ACROSS, PATTERNS, type Pattern } from "@/src/shared/render/patterns"
import { buildRoom, type BuiltRoom } from "@/src/render/room"
import { POLISHED } from "@/src/shared/render/shapes"
import { mudPatch } from "@/src/render/mud"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { WALL_HEIGHT, WALL_THICKNESS } from "@/src/render/view"
import { DOOR, doorPlaces, drawnWalls } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import {
  middleOf,
  type Door,
  type InnDoor,
  type Point,
  type Rect,
  type RoomMap,
} from "@/src/sim/world"
import { inRoom } from "../places"
import {
  coversOf,
  createSight,
  isInSight,
  nearlyInSight,
  seenAt,
  standingPartsOf,
} from "../shared/render/looking"

const builtOf = (map: string) =>
  buildRoom(innWorld.rooms[map], new MeshLambertMaterial())
const build = (map: string) => builtOf(map).group

/** How much a pattern on the walls shines, if it is there. */
const glossOf = (map: string, pattern: Pattern) => {
  const walls = build(map).getObjectByName("walls") as Mesh
  return coversOf(walls.geometry).find((each) => each.pattern === pattern)
    ?.gloss
}

const rooms = Object.entries(innWorld.rooms)

/** Opens or shuts every door of a room that is built from this map. */
const withDoors = (built: BuiltRoom, room: RoomMap, open: boolean) => {
  built.showDoors(Object.fromEntries(room.doors.map(({ id }) => [id, open])))
  return built.group
}

/** A point in a room, from its corner in tiles, as a point in the inn's space. */
const inRoomSpace = (map: string, { x, y, z }: SpacePoint): SpacePoint => {
  const corner = toSpace(innWorld.rooms[map])
  return { x: corner.x + x, y, z: corner.z + z }
}

/** Spots a fifth of a tile apart, all over these areas. */
const spotsIn = (areas: readonly Rect[]) =>
  areas.flatMap(({ x, y, width, height }) => {
    const spots = []
    for (let right = 320; right < width; right += 640) {
      for (let down = 320; down < height; down += 640) {
        spots.push({ x: x + right, y: y + down })
      }
    }
    return spots
  })

describe("a room", () => {
  it("has a floor, with the furniture standing on it", () => {
    const room = build("room-3")
    const { markers, furniture } = innWorld.rooms["room-3"]
    const middleOfThe = (kind: string) =>
      middleOf(furniture.find((piece) => piece.kind === kind)!)
    expect(seenAt(room, toSpace(markers["guest-spot"]))).toBe("floor")
    expect(seenAt(room, toSpace(middleOfThe("wardrobe"), 1))).toBe("furniture")
    const bathroom = build("room-3-bathroom")
    const toilet = innWorld.rooms["room-3-bathroom"].furniture.find(
      ({ kind }) => kind === "toilet",
    )!
    expect(seenAt(bathroom, toSpace(middleOf(toilet), 0.4))).toBe("furniture")
  })

  it.each(rooms)("has every piece of furniture of %s", (map) => {
    const room = build(map)
    for (const piece of innWorld.rooms[map].furniture) {
      // Somewhere on it: a basin stands small against the wall.
      const { x, y, width, height } = piece
      const spots = [0.2, 0.5, 0.8].flatMap((across) =>
        [0.2, 0.5, 0.8].map((down) => ({
          x: x + across * width,
          y: y + down * height,
        })),
      )
      const seen = spots.map((spot) => seenAt(room, toSpace(spot, 0.3)))
      const name = piece.kind === "stairs" ? "stairs" : "furniture"
      expect(seen, JSON.stringify(piece)).toContain(name)
    }
  })

  it.each(rooms)("has its doors in the walls of %s", (map) => {
    const room = build(map)
    const { frontDoor } = innWorld.rooms[map]
    for (const { facing, x, y, width, height } of innWorld.rooms[map].doors) {
      // There is only a low wall on the right and in front.
      if (facing === "west" || facing === "north") continue
      // The front door has glass in its leaf.
      const own = x === frontDoor?.x ? ["leaf", "panes"] : ["leaf"]
      const [face, aside] =
        facing === "east"
          ? [
              { x, y: y + height / 2 },
              { x, y: y - 1600 },
            ]
          : [
              { x: x + width / 2, y },
              { x: x - 1600, y },
            ]
      // Its leaf, which turns on its own
      expect(own).toContain(seenAt(room, toSpace(face, 1)))
      // The wall beside it, or what stands before that
      expect(["walls", "furniture"]).toContain(seenAt(room, toSpace(aside, 1)))
    }
  })

  /** The doorways in the low wall at the front of a room. */
  const frontDoorsOf = ({ doors }: RoomMap): Door[] =>
    doors.filter(({ facing }) => facing === "north")

  const withFrontDoors = rooms.filter(
    ([, room]) => frontDoorsOf(room).length > 0,
  )

  it("has doorways in the front walls of the guest rooms, the manager's, the hallway, the lobby, the closet, the passage and the street", () => {
    expect(withFrontDoors.map(([map]) => map).toSorted()).toEqual([
      "hallway",
      "lobby",
      "manager-room",
      "passage",
      "room-1",
      "room-3",
      "room-5",
      "street",
      "supply-closet",
    ])
  })

  it.each(withFrontDoors)(
    "has the doorway at the front of %s open when it is, with a post to each side",
    (map) => {
      const room = withDoors(builtOf(map), innWorld.rooms[map], true)
      const shut = withDoors(builtOf(map), innWorld.rooms[map], false)
      for (const door of frontDoorsOf(innWorld.rooms[map])) {
        const { x } = toSpace(door)
        // The front wall is just past the door's tile.
        const { z } = toSpace({ x: door.x, y: door.y + door.height })
        for (const along of [0.6, 1, 1.4]) {
          const spot = { x: x + along, y: 0.02, z: z + 0.1 }
          expect(seenAt(room, spot)).toBe("floor")
          expect(seenAt(shut, spot)).toBe("leaf")
        }
        for (const along of [0.28, 1.72]) {
          // Taller than the wall they stand in, or they would be lost in it
          expect(seenAt(room, { x: x + along, y: 0.8, z: z + 0.14 })).toBe(
            "frame",
          )
        }
        // On the side without the hinge, as the open leaf is before the other
        expect(seenAt(room, { x: x + 2.4, y: 0.45, z: z + 0.14 })).toBe("walls")
      }
    },
  )

  /** The doors at the back of a room, the front door too. */
  const backDoorsOf = ({ doors }: RoomMap): Rect[] =>
    doors.filter(({ facing }) => !facing)

  /** The highest, or the furthest south, that a part of a room comes there. */
  const mostOf = (
    map: string,
    part: string,
    [west, east]: readonly [number, number],
    [north, south]: readonly [number, number],
    way: "y" | "z",
  ) => {
    const mesh = build(map).getObjectByName(part) as Mesh
    const places = mesh.geometry.getAttribute("position")
    let most = -Infinity
    for (let i = 0; i < places.count; i += 1) {
      const at = new Vector3().fromBufferAttribute(places as never, i)
      const isThere =
        at.x >= west && at.x <= east && at.z >= north && at.z <= south
      if (isThere) most = Math.max(most, at[way])
    }
    return most
  }

  it.each(rooms)("has the doors of %s set back in their frames", (map) => {
    const room = withDoors(builtOf(map), innWorld.rooms[map], false)
    room.updateMatrixWorld()
    for (const door of innWorld.rooms[map].doors) {
      if (door.facing) continue
      const { x, z } = toSpace(door)
      const middle = x + 1
      const leaf = room
        .getObjectByName(`door ${door.id}`)!
        .getObjectByName("leaf") as Mesh
      const places = leaf.geometry.getAttribute("position")
      const surface = leaf.geometry.getAttribute("surface")
      // Its wood, as its knob does come out
      const out = Array.from({ length: places.count }, (_, i) =>
        PATTERNS[surface.getZ(i)] === "wood"
          ? leaf.localToWorld(
              new Vector3().fromBufferAttribute(places as never, i),
            ).z - z
          : -Infinity,
      )
      for (const [from, to] of [
        [-0.8, -0.67],
        [0.67, 0.8],
      ]) {
        const along = [middle + from, middle + to] as const
        const post = mostOf(map, "doors", along, [z - 1, z + 0.5], "z") - z
        expect(post).toBeGreaterThan(Math.max(...out) + 0.02)
      }
    }
  })

  it.each(rooms)("leaves no sliver of wall over the doors of %s", (map) => {
    const walls = build(map).getObjectByName("walls") as Mesh
    const places = walls.geometry.getAttribute("position")
    for (const door of backDoorsOf(innWorld.rooms[map])) {
      const { x, z } = toSpace(door)
      const near = [z - 0.1, z + 0.5] as const
      const top = mostOf(map, "doors", [x, x + 2], near, "y")
      // What comes out of the wall over it: the moulding under the cap
      const over = Array.from({ length: places.count }, (_, i) => ({
        ...{ y: places.getY(i), out: places.getZ(i) - z },
      })).filter(({ y, out }) => y > 1.7 && out > 0.03 && out < 0.04)
      expect(over.length).toBeGreaterThan(0)
      expect(Math.min(...over.map(({ y }) => y))).toBeCloseTo(top)
    }
  })

  it.each(rooms)("has round arches for the doors of %s", (map) => {
    const room = withDoors(builtOf(map), innWorld.rooms[map], false)
    for (const door of backDoorsOf(innWorld.rooms[map])) {
      const { x, z } = toSpace(door)
      const middle = x + 1
      const at = (aside: number, y: number) =>
        seenAt(room, { x: middle + aside, y, z })
      const top = DOOR.height - 0.1
      expect(["leaf", "panes"]).toContain(at(0, top - 0.15))
      // Its corners are round: its frame is there, and then the wall.
      const corner = DOOR.width / 2 - 0.06
      const past = DOOR.width / 2 + DOOR.frame
      for (const side of [-1, 1]) {
        expect(at(side * corner, top)).toBe("doors")
        expect(at(side * (past - 0.02), DOOR.height)).toBe("walls")
      }
    }
  })

  /** What of a leaf is polished brass, as wide as it is. */
  const brassOf = (map: string, id: string) => {
    const { geometry } = build(map)
      .getObjectByName(`door ${id}`)!
      .getObjectByName("leaf") as Mesh
    const places = geometry.getAttribute("position")
    const surface = geometry.getAttribute("surface")
    return Array.from({ length: places.count }, (_, i) => i)
      .filter((i) => surface.getW(i) >= POLISHED)
      .map((i) => new Vector3().fromBufferAttribute(places as never, i))
  }

  it("has a big round knob on both sides of its doors", () => {
    const { id } = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "room-3",
    )!
    const outs = brassOf("hallway", id).map(({ z }) => z)
    const furthest = [Math.min(...outs), Math.max(...outs)]
    for (const out of furthest) {
      const knob = brassOf("hallway", id).filter(
        ({ z }) => Math.abs(z - out) < 0.08,
      )
      const tall = knob.map(({ y }) => y)
      expect(Math.max(...tall) - Math.min(...tall)).toBeGreaterThan(0.15)
    }
  })

  it("has a porthole in the doors that guests have nothing to do with", () => {
    const { doors } = innWorld.rooms.hallway
    const hasPorthole = (id: string) =>
      // Brass up there, in the middle of it
      brassOf("hallway", id).some(({ y }) => y > 1.3)
    const toRoom = doors.find(({ to }) => to.room === "room-3")!
    const toLobby = doors.find(({ to }) => to.room === "lobby")!
    expect(hasPorthole(toRoom.id)).toBe(false)
    expect(hasPorthole(toLobby.id)).toBe(true)
  })

  /** The leaf of the hallway's door to room 3. */
  const leafOfHallway = () =>
    build("hallway")
      .getObjectByName("door hallway/room-3")!
      .getObjectByName("leaf") as Mesh

  it("has brass on its doors, which shines more than their varnish", () => {
    const doors = leafOfHallway()
    const covers = coversOf(doors.geometry)
    const varnish = covers.filter(({ pattern }) => pattern === "wood")
    expect(varnish.length).toBeGreaterThan(0)
    const most = Math.max(...varnish.map(({ gloss }) => gloss))
    expect(most).toBeGreaterThan(0)
    expect(Math.max(...covers.map(({ gloss }) => gloss))).toBeGreaterThan(
      2 * most,
    )
  })

  it("has the grain of its doors run up", () => {
    const doors = leafOfHallway()
    const places = doors.geometry.getAttribute("position")
    const normals = doors.geometry.getAttribute("normal")
    const surface = doors.geometry.getAttribute("surface")
    let wooden = 0
    for (let i = 0; i < places.count; i += 1) {
      if (PATTERNS[surface.getZ(i)] !== "wood") continue
      if (normals.getZ(i) < 0.9) continue
      wooden += 1
      // Grain runs across the pattern.
      expect(surface.getX(i) * ACROSS.wood).toBeCloseTo(places.getY(i))
    }
    expect(wooden).toBeGreaterThan(0)
  })

  it.each(["hallway", "lobby", "room-3", "manager-room"])(
    "has plaster on the walls of %s, nearly matt",
    (map) => {
      const gloss = glossOf(map, "plaster")
      expect(gloss).toBeGreaterThan(0)
      expect(gloss).toBeLessThan(0.3)
    },
  )

  /** The colour that covers most of a part of a room, with that pattern. */
  const mainColorOf = (map: string, part: string, pattern: Pattern) => {
    const { geometry } = build(map).getObjectByName(part) as Mesh
    const colors = geometry.getAttribute("color")
    const surface = geometry.getAttribute("surface")
    const counts = new Map<string, number>()
    for (let i = 0; i < colors.count; i += 1) {
      if (PATTERNS[surface.getZ(i)] !== pattern) continue
      const color = [colors.getX(i), colors.getY(i), colors.getZ(i)]
      const key = color.map((each) => each.toFixed(3)).join()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts].toSorted(([, a], [, b]) => b - a)[0]?.[0]
  }

  /** How light a colour is that covers most of something, from 0 to 1. */
  const lightOf = (color: string | undefined) => {
    const [r, g, b] = color!.split(",").map(Number)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  it("has plaster, panels and boards of its own in every kind of room", () => {
    const kinds = ["lobby", "hallway", "room-3", "manager-room"]
    const looks = [
      ...kinds.flatMap((map) => [
        mainColorOf(map, "walls", "plaster"),
        mainColorOf(map, "floor", "boards"),
      ]),
      mainColorOf("street", "floor", "cobbles"),
    ]
    expect(looks).not.toContain(undefined)
    expect(new Set(looks).size).toBe(looks.length)
  })

  it.each(["lobby", "hallway", "room-3", "manager-room"])(
    "has pale plaster in %s, over panels and boards that are far darker",
    (map) => {
      const plaster = lightOf(mainColorOf(map, "walls", "plaster"))
      expect(plaster).toBeGreaterThan(
        5 * lightOf(mainColorOf(map, "walls", "plain")),
      )
      expect(plaster).toBeGreaterThan(
        5 * lightOf(mainColorOf(map, "floor", "boards")),
      )
    },
  )

  it("has mud on its boards that is far lighter than they are", () => {
    const colors = mudPatch(CONFIG.mudPatch, CONFIG.unitsPerTile).getAttribute(
      "color",
    )
    // What most of it is made of
    const counts = new Map<string, number>()
    for (let i = 0; i < colors.count; i += 1) {
      const key = [colors.getX(i), colors.getY(i), colors.getZ(i)].join()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const mud = Math.min(...[...counts.keys()].map(lightOf))
    for (const map of ["lobby", "hallway", "room-3", "manager-room"]) {
      expect(mud).toBeGreaterThan(
        1.5 * lightOf(mainColorOf(map, "floor", "boards")),
      )
    }
  })

  it("has a front door of its own kind, with glass to see out by, which opens", () => {
    const { lobby } = innWorld.rooms
    const { x, y, width } = lobby.frontDoor!
    const face = { x: x + width / 2, y }
    const room = build("lobby")
    expect(seenAt(room, toSpace(face, 0.4))).toBe("leaf")
    expect(seenAt(room, toSpace(face, 1.1))).toBe("panes")
    expect(seenAt(room, toSpace({ ...face, x: x - 960 }, 1.9))).toBe("walls")

    const [inner] = lobby.doors
    const front = lobby.doors.find((door) => door.to.room === "street")!
    expect(front).toMatchObject(lobby.frontDoor!)
    // With the leaves of the doors, as they stand
    room.updateMatrixWorld()
    const meshes = [
      room.getObjectByName(`door ${front.id}`)!.getObjectByName("leaf"),
      room.getObjectByName(`door ${inner.id}`)!.getObjectByName("leaf"),
    ] as Mesh[]
    /** What colours there are on the door in front of this spot. */
    const colorsAt = ({ x, y }: Point) => {
      const spot = toSpace({ x, y })
      const found = new Set<string>()
      for (const { geometry, matrixWorld } of meshes) {
        const places = geometry.getAttribute("position")
        const colors = geometry.getAttribute("color")
        for (let i = 0; i < places.count; i += 1) {
          const at = new Vector3().fromBufferAttribute(places as never, i)
          at.applyMatrix4(matrixWorld)
          if (Math.abs(at.x - spot.x) > 0.62) continue
          if (Math.abs(at.z - spot.z) > 0.2) continue
          found.add(
            [colors.getX(i), colors.getY(i), colors.getZ(i)]
              .map((each) => each.toFixed(2))
              .join(),
          )
        }
      }
      return found
    }
    const others = colorsAt({ x: inner.x + inner.width / 2, y: inner.y })
    const own = [...colorsAt(face)].filter((color) => !others.has(color))
    // Its wood and its glass
    expect(own.length).toBeGreaterThanOrEqual(2)
    expect(others.size).toBeGreaterThan(0)
  })

  it("has glazed tiles on the walls of its bathroom", () => {
    expect(glossOf("room-3-bathroom", "glazed")).toBeGreaterThanOrEqual(1)
  })

  it.each(rooms)("has a threshold at every door of %s", (map) => {
    const floorAt = (
      ...[x, z]: [readonly [number, number], readonly [number, number]]
    ) => mostOf(map, "floor", x, z, "y")
    for (const door of backDoorsOf(innWorld.rooms[map])) {
      const { x, z } = toSpace(door)
      const height = floorAt([x + 0.3, x + 1.7], [z - 0.1, z + 0.3])
      expect(height).toBeGreaterThan(0)
      // Too low to trip over, or to be taken for something to see to
      expect(height).toBeLessThan(0.04)
    }
    for (const door of frontDoorsOf(innWorld.rooms[map])) {
      const { x } = toSpace(door)
      const { z } = toSpace({ x: door.x, y: door.y + door.height })
      const height = floorAt([x + 0.3, x + 1.7], [z - 0.2, z + 0.3])
      expect(height).toBeGreaterThan(0)
      expect(height).toBeLessThan(0.04)
    }
  })

  it("has tall walls at the back", () => {
    const hallway = build("hallway")
    const inHallway = (spot: SpacePoint) => inRoomSpace("hallway", spot)
    expect(seenAt(hallway, inHallway({ x: 10.1, y: 1.8, z: 6 }))).toBe("walls")
    expect(seenAt(hallway, inHallway({ x: 1, y: 1.8, z: 8 }))).toBe("walls")
    const bedroom = build("room-3")
    const [floor] = innWorld.rooms["room-3"].floors
    const east = { x: floor.x + 0.87 * floor.width, y: floor.y }
    expect(seenAt(bedroom, toSpace(east, 1.8))).toBe("walls")
    const bathroom = build("room-3-bathroom")
    const inBathroom = (spot: SpacePoint) =>
      inRoomSpace("room-3-bathroom", spot)
    expect(seenAt(bathroom, inBathroom({ x: 3.5, y: 1.8, z: 8 }))).toBe("walls")
    expect(seenAt(bathroom, inBathroom({ x: 1, y: 1.8, z: 10 }))).toBe("walls")
  })

  it.each(rooms)(
    "hides nothing above the knees behind the walls of %s",
    (map) => {
      const room = build(map)
      for (const part of room.children) {
        part.visible = ["walls", "floor"].includes(part.name)
      }
      for (const spot of spotsIn(innWorld.rooms[map].floors)) {
        expect(isInSight(room, toSpace(spot, 0.45)), JSON.stringify(spot)).toBe(
          true,
        )
      }
    },
  )

  it.each(rooms)("draws only the inner edge of the walls of %s", (map) => {
    const room = build(map)
    room.updateMatrixWorld()
    const around = new Box3()
    for (const floor of innWorld.rooms[map].floors) {
      const { x, z } = toSpace(floor)
      const end = toSpace({
        x: floor.x + floor.width,
        y: floor.y + floor.height,
      })
      around.expandByPoint(new Vector3(x, -1, z))
      around.expandByPoint(new Vector3(end.x, WALL_HEIGHT + 0.01, end.z))
    }
    const edge = WALL_THICKNESS + 0.001
    around.expandByVector(new Vector3(edge, 0, edge))
    const walls = new Box3().setFromObject(room.getObjectByName("walls")!)
    expect(around.containsBox(walls)).toBe(true)
  })

  it.each(rooms)("draws no part of %s's walls twice at one height", (map) => {
    const walls = drawnWalls(innWorld.rooms[map])
    expect(walls.length).toBeGreaterThan(3)
    walls.forEach(({ area: one, height }, index) => {
      for (const { area: other, height: otherHeight } of walls.slice(
        index + 1,
      )) {
        if (height !== otherHeight) continue
        const shared = [
          Math.min(one.x + one.width, other.x + other.width) -
            Math.max(one.x, other.x),
          Math.min(one.z + one.depth, other.z + other.depth) -
            Math.max(one.z, other.z),
        ]
        expect(
          Math.min(...shared),
          JSON.stringify([one, other]),
        ).toBeLessThanOrEqual(1e-9)
      }
    })
  })

  it("has no gaps where walls meet", () => {
    const hallway = build("hallway")
    const end = innWorld.rooms.hallway.width / CONFIG.unitsPerTile - 1
    // Just outside each corner of the floor
    for (const [x, z] of [
      [0.8, 5.8],
      [end + 0.2, 5.8],
      [end + 0.2, 10.2],
      [0.8, 10.2],
    ]) {
      expect(
        seenAt(hallway, inRoomSpace("hallway", { x, y: 0.4, z })),
        `${x}, ${z}`,
      ).toBe("walls")
    }
    const bedroom = build("room-3")
    const [floor] = innWorld.rooms["room-3"].floors
    const past = 0.2 * CONFIG.unitsPerTile
    const y = floor.y + floor.height + past
    for (const x of [floor.x - past, floor.x + floor.width + past])
      expect(seenAt(bedroom, toSpace({ x, y }, 0.4))).toBe("walls")
  })

  it.each(Object.keys(innWorld.guestRooms))(
    "hides nothing of who sits at the desk of %s from the chest up, nor what they work on",
    (map) => {
      // With its doors shut: nobody but them need be there
      const isSeen = nearlyInSight(createSight(build(map)))
      const areaOf = (kind: string) => {
        const { x, y, width, height } = innWorld.rooms[map].furniture.find(
          (piece) => piece.kind === kind,
        )!
        return { x, y: y + height / 2, width }
      }
      const [chair, desk] = [areaOf("desk-chair"), areaOf("writing-desk")]
      const on = (x: number, height: number) =>
        isSeen(toSpace({ x, y: chair.y }, height))
      const seat = chair.x + 0.3 * chair.width
      // Over the rungs of the chair's back, which one sees between
      for (const height of [0.95, 1.1, 1.3]) expect(on(seat, height)).toBe(true)
      const work = desk.x + desk.width / 2
      for (const height of [0.85, 1]) expect(on(work, height)).toBe(true)
    },
  )

  it.each(rooms)("never hides anyone's head or chest in %s", (map) => {
    // A hair beside counts too, so that where the room is can't decide it
    const room = build(map)
    // Doors in low walls are seen through instead: see innScene.test.ts.
    for (const part of standingPartsOf(room)) part.visible = false
    const isSeen = nearlyInSight(createSight(room))
    const { floors } = innWorld.rooms[map]
    const spots = spotsIn(floors).filter(
      (spot) => !isStuck(spot, innWorld.rooms[map], CONFIG),
    )
    expect(spots.length).toBeGreaterThan(50)
    // Furniture does hide the floor behind it, so this would see it.
    const behind = spotsIn(floors).filter(
      (spot) => !isSeen(toSpace(spot, 0.05)),
    )
    expect(behind.length).toBeGreaterThan(0)
    for (const spot of spots) {
      for (const height of [0.8, 1.2]) {
        expect(
          isSeen(toSpace(spot, height)),
          `${JSON.stringify(spot)} at ${height}`,
        ).toBe(true)
      }
    }
  })
})

/** How big the doors of a room are, their frames and leaves together. */
const boundsOf = (room: RoomMap) => {
  const built = buildRoom(room, new MeshLambertMaterial()).group
  const bounds = new Box3()
  for (const name of ["doors", "frame"]) {
    const part = built.getObjectByName(name)
    if (part) bounds.expandByObject(part)
  }
  for (const { id } of room.doors) {
    bounds.expandByObject(built.getObjectByName(`door ${id}`)!)
  }
  return bounds.getSize(new Vector3())
}

describe("a room with a door in its front wall", () => {
  const { hallway } = innWorld.rooms
  const { unitsPerTile } = CONFIG
  const at = (spot: SpacePoint) => inRoomSpace("hallway", spot)
  const front: RoomMap = {
    ...hallway,
    doors: [
      {
        ...inRoom("hallway", { x: 3 * unitsPerTile, y: 9 * unitsPerTile }),
        ...{ width: 2 * unitsPerTile, height: unitsPerTile },
        ...{
          facing: "north" as const,
          to: { room: "room-3", marker: "entrance" },
          id: "hallway/room-3",
        },
      },
    ],
  }
  const built = () => buildRoom(front, new MeshLambertMaterial())
  const build = () => built().group

  it("has it open when it is, with a post to each side", () => {
    const room = withDoors(built(), front, true)
    const shut = withDoors(built(), front, false)
    for (const x of [3.6, 4, 4.4]) {
      expect(seenAt(room, at({ x, y: 0.02, z: 10.1 }))).toBe("floor")
      expect(seenAt(shut, at({ x, y: 0.02, z: 10.1 }))).toBe("leaf")
    }
    for (const x of [3.28, 4.72]) {
      // Taller than the wall they stand in, or they would be lost in it
      expect(seenAt(room, at({ x, y: 0.8, z: 10.14 }))).toBe("frame")
    }
    expect(seenAt(room, at({ x: 5.4, y: 0.45, z: 10.14 }))).toBe("walls")
  })

  it("has it as tall as the one on the right, turned along the wall", () => {
    const right: InnDoor = {
      ...front.doors[0],
      // In the right wall
      ...inRoom("hallway", {
        x: hallway.width - 2 * unitsPerTile,
        y: 7 * unitsPerTile,
      }),
      ...{ width: unitsPerTile, height: 2 * unitsPerTile },
      facing: "west",
    }
    const inFront = boundsOf(front)
    const onRight = boundsOf({ ...hallway, doors: [right] })
    expect(inFront.y).toBeCloseTo(onRight.y)
    expect([inFront.x, inFront.z]).toEqual([
      expect.closeTo(onRight.z),
      expect.closeTo(onRight.x),
    ])
  })

  it("has a threshold through it", () => {
    const { geometry } = build().getObjectByName("floor") as Mesh
    const places = geometry.getAttribute("position")
    let most = -Infinity
    const from = at({ x: 3.3, y: 0, z: 9.8 })
    const to = at({ x: 4.7, y: 0, z: 10.3 })
    for (let i = 0; i < places.count; i += 1) {
      const [x, z] = [places.getX(i), places.getZ(i)]
      if (x < from.x || x > to.x || z < from.z || z > to.z) continue
      most = Math.max(most, places.getY(i))
    }
    expect(most).toBeGreaterThan(0)
    expect(most).toBeLessThan(0.04)
  })
})

describe("a room with doors in its side walls", () => {
  const { hallway } = innWorld.rooms
  const { unitsPerTile } = CONFIG
  const at = (spot: SpacePoint) => inRoomSpace("hallway", spot)
  const zone = (x: number): Rect => ({
    ...inRoom("hallway", { x: x * unitsPerTile, y: 7 * unitsPerTile }),
    ...{ width: unitsPerTile, height: 2 * unitsPerTile },
  })
  const to = { room: "room-3", marker: "entrance" }
  const id = "hallway/room-3"
  /** Where the right wall is, in tiles from the hallway's corner. */
  const end = hallway.width / unitsPerTile - 1
  const both: RoomMap = {
    ...hallway,
    doors: [
      { ...zone(1), to, id, facing: "east" },
      { ...zone(end - 1), to, id, facing: "west" },
    ],
  }
  const built = () => buildRoom(both, new MeshLambertMaterial())
  const build = () => built().group

  it("has the one on the left as tall and as deep as one at the back", () => {
    const [back] = hallway.doors
    const atBack = boundsOf({ ...hallway, doors: [back] })
    const onLeft = boundsOf({ ...both, doors: [both.doors[0]] })
    expect(onLeft.y).toBeCloseTo(atBack.y)
    expect([onLeft.x, onLeft.z]).toEqual([
      expect.closeTo(atBack.z),
      expect.closeTo(atBack.x),
    ])

    const room = build()
    expect(seenAt(room, at({ x: 1, y: 1, z: 8 }))).toBe("leaf")
    expect(seenAt(room, at({ x: 1, y: 1, z: 6.8 }))).toBe("walls")
    expect(seenAt(room, at({ x: 1, y: 1, z: 9.2 }))).toBe("walls")
  })

  it("has the one on the right open when it is, with a post to each side", () => {
    const room = withDoors(built(), both, true)
    const shut = withDoors(built(), both, false)
    for (const z of [7.6, 8, 8.4]) {
      expect(seenAt(room, at({ x: end + 0.1, y: 0.02, z }))).toBe("floor")
      expect(seenAt(shut, at({ x: end + 0.1, y: 0.02, z }))).toBe("leaf")
    }
    for (const z of [7.28, 8.72]) {
      // Taller than the wall they stand in, or they would be lost in it
      expect(seenAt(room, at({ x: end + 0.14, y: 0.8, z }))).toBe("frame")
    }
    expect(seenAt(room, at({ x: end + 0.14, y: 0.45, z: 9.4 }))).toBe("walls")
  })

  it("has a threshold at both, along their walls", () => {
    const { geometry } = build().getObjectByName("floor") as Mesh
    const places = geometry.getAttribute("position")
    const highest = ([west, east]: readonly [number, number]) => {
      const from = at({ x: west, y: 0, z: 7.3 })
      const to = at({ x: east, y: 0, z: 8.7 })
      let most = -Infinity
      for (let i = 0; i < places.count; i += 1) {
        const [x, z] = [places.getX(i), places.getZ(i)]
        if (x < from.x || x > to.x || z < from.z || z > to.z) continue
        most = Math.max(most, places.getY(i))
      }
      return most
    }
    for (const strip of [
      [0.9, 1.3],
      [end - 0.3, end + 0.3],
    ] as const) {
      expect(highest(strip)).toBeGreaterThan(0)
      expect(highest(strip)).toBeLessThan(0.04)
    }
  })
})

describe("the doors of the inn", () => {
  /** Every door drawn in a room of the inn, with that room. */
  const innDoors = rooms.flatMap(([map, room]) =>
    room.doors.map((door) => ({ map, door })),
  )

  const byRoom = innDoors.map(({ map, door }) => [map, door.id] as const)

  it.each(byRoom)(
    "has the leaf of each door of %s on its own, found by %s",
    (map, id) => {
      const leaf = build(map).getObjectByName(`door ${id}`)
      expect(leaf?.getObjectByName("leaf")).toBeInstanceOf(Mesh)
    },
  )

  /** Where a door is drawn in a room, by its id. */
  const placeIn = (map: string, id: string) =>
    doorPlaces(innWorld.rooms[map], CONFIG).find((place) => place.id === id)!

  /** A room with its doors open or shut, as these say. */
  const builtWith = (map: string, doors: Record<string, boolean>) => {
    const room = builtOf(map)
    room.showDoors(doors)
    return room.group
  }

  /** Where the leaf of a door is in the inn, along its wall and across it. */
  const leafIn = (room: Group, map: string, id: string) => {
    const { facing } = placeIn(map, id)
    const bounds = new Box3().setFromObject(room.getObjectByName(`door ${id}`)!)
    const isAlongX = facing === "south" || facing === "north"
    const [along, across] = isAlongX
      ? (["x", "z"] as const)
      : (["z", "x"] as const)
    return {
      bounds,
      along: { from: bounds.min[along], to: bounds.max[along] },
      across: { from: bounds.min[across], to: bounds.max[across] },
    }
  }

  it.each(byRoom)(
    "has each door of %s fill its doorway when shut: %s",
    (map, id) => {
      const { middle } = placeIn(map, id)
      const { along, across } = leafIn(builtWith(map, { [id]: false }), map, id)
      expect(along.to - along.from).toBeCloseTo(DOOR.width, 2)
      expect((along.from + along.to) / 2).toBeCloseTo(middle, 2)
      // With a knob on each side
      expect(across.to - across.from).toBeLessThan(0.4)
    },
  )

  it.each(byRoom)(
    "has each door of %s at its full height, in a frame over it: %s",
    (map, id) => {
      const { wall, middle, facing } = placeIn(map, id)
      for (const open of [true, false]) {
        const room = builtWith(map, { [id]: open })
        const { bounds } = leafIn(room, map, id)
        expect(bounds.max.y).toBeGreaterThan(DOOR.height - 0.02)
        const over = { x: middle, y: DOOR.height + DOOR.frame / 2, z: wall }
        const spot =
          facing === "south" || facing === "north"
            ? over
            : { ...over, x: wall, z: middle }
        expect(["doors", "frame"]).toContain(seenAt(room, spot))
      }
    },
  )

  it.each(byRoom)(
    "has each door of %s turn a quarter on its hinge when open: %s",
    (map, id) => {
      const { facing, wall } = placeIn(map, id)
      const { along, across } = leafIn(builtWith(map, { [id]: true }), map, id)
      expect(across.to - across.from).toBeCloseTo(DOOR.width, 2)
      expect(along.to - along.from).toBeLessThan(0.4)
      // Into the room from a wall one sees the face of, and out of it from one
      // that one sees the back of
      const isInto = facing === "south" || facing === "east"
      expect(across.from).toBeGreaterThan(
        isInto ? wall - 0.01 : wall + WALL_THICKNESS,
      )
    },
  )

  it.each(rooms)(
    "has one thing at each spot of the doors of %s, or they would shimmer",
    (map, room) => {
      const built = builtOf(map)
      const towards = createCamera().position.normalize()
      for (const open of [true, false]) {
        withDoors(built, room, open).updateMatrixWorld()
        for (const { id } of room.doors) {
          const door = built.group.getObjectByName(`door ${id}`)!
          const leaf = door.getObjectByName("leaf") as Mesh
          const colors = leaf.geometry.getAttribute("color")
          const { min, max } = new Box3().setFromObject(leaf)
          const spots = [0.12, 0.31, 0.5, 0.69, 0.88, 0.93]
          for (const [along, up] of spots.flatMap((x) =>
            spots.map((y) => [x, y]),
          )) {
            const from = new Vector3(along, up, along)
              .multiply(max.clone().sub(min))
              .add(min)
              .addScaledVector(towards, 50)
            const ray = new Raycaster(from, towards.clone().negate())
            const hits = ray.intersectObject(leaf)
            const seen = hits
              .filter(({ distance }) => distance - hits[0].distance < 0.001)
              .map(({ face }) => colors.getX(face!.a).toFixed(3))
            expect(new Set(seen).size, id).toBeLessThanOrEqual(1)
          }
        }
      }
    },
  )

  it.each(rooms)(
    "has a dark doorway behind each open door of %s on a wall one sees",
    (map, room) => {
      const open = withDoors(builtOf(map), room, true)
      const shut = withDoors(builtOf(map), room, false)
      for (const { facing, x, y, width, height } of room.doors) {
        if (facing === "west" || facing === "north") continue
        const face =
          facing === "east" ? { x, y: y + height / 2 } : { x: x + width / 2, y }
        // The front door has glass in its leaf.
        const own = x === room.frontDoor?.x ? ["leaf", "panes"] : ["leaf"]
        for (const up of [0.3, 1, 1.5]) {
          expect(seenAt(open, toSpace(face, up))).toBe("opening")
          expect(own).toContain(seenAt(shut, toSpace(face, up)))
        }
      }
      const dark = open.getObjectByName("opening") as Mesh | undefined
      if (!dark) return
      const colors = dark.geometry.getAttribute("color")
      for (let i = 0; i < colors.count; i += 1) {
        const color = [colors.getX(i), colors.getY(i), colors.getZ(i)]
        expect(Math.max(...color)).toBeLessThan(0.05)
      }
    },
  )

  it.each([...new Set(innDoors.map(({ door }) => door.id))])(
    "has both rooms draw the door %s open the same way",
    (id) => {
      const [one, other] = innDoors
        .filter(({ door }) => door.id === id)
        .map(({ map }) => leafIn(builtWith(map, { [id]: true }), map, id))
      expect(other).toBeDefined()
      // On the same hinge, to the same side of the wall
      const flat = (bounds: Box3) =>
        new Box3(
          new Vector3(bounds.min.x, 0, bounds.min.z),
          new Vector3(bounds.max.x, 1, bounds.max.z),
        )
      const both = flat(one.bounds).intersect(flat(other.bounds))
      expect(both.isEmpty()).toBe(false)
      const size = both.getSize(new Vector3())
      expect(Math.max(size.x, size.z)).toBeGreaterThan(DOOR.width / 3)
    },
  )
})
