import { describe, expect, it } from "vitest"
import { Box3, MeshLambertMaterial, Vector3 } from "three"
import { buildRoom, drawnWalls } from "@/src/render/room"
import { toSpace } from "@/src/render/space"
import { WALL_HEIGHT, WALL_THICKNESS } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import type { Rect } from "@/src/sim/world"
import { createSight, isInSight, seenAt } from "./looking"

const build = (map: string) =>
  buildRoom(innWorld.maps[map], new MeshLambertMaterial())

const rooms = Object.entries(innWorld.maps)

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
    const room = build("room-1")
    expect(seenAt(room, { x: 9, y: 0, z: 12 })).toBe("floor")
    expect(seenAt(room, { x: 11, y: 1, z: 8 })).toBe("furniture")
    expect(seenAt(room, { x: 2.5, y: 0.4, z: 8.5 })).toBe("furniture")
  })

  it.each(rooms)("has every piece of furniture of %s", (map) => {
    const room = build(map)
    for (const { x, y, width, height } of innWorld.maps[map].furniture) {
      const middle = { x: x + width / 2, y: y + height / 2 }
      expect(seenAt(room, toSpace(middle, 0.3))).toBe("furniture")
    }
  })

  it.each(rooms)("has its doors in the back wall of %s", (map) => {
    const room = build(map)
    for (const { x, y, width } of innWorld.maps[map].doors) {
      const face = { x: x + width / 2, y }
      expect(seenAt(room, toSpace(face, 1))).toBe("doors")
      expect(seenAt(room, toSpace({ ...face, x: x - 1600 }, 1))).toBe("walls")
    }
  })

  it("has tall walls at the back", () => {
    const hallway = build("hallway")
    expect(seenAt(hallway, { x: 9.5, y: 1.8, z: 6 })).toBe("walls")
    expect(seenAt(hallway, { x: 1, y: 1.8, z: 8 })).toBe("walls")
    const bedroom = build("room-1")
    expect(seenAt(bedroom, { x: 14.5, y: 1.8, z: 7 })).toBe("walls")
    expect(seenAt(bedroom, { x: 3.5, y: 1.8, z: 8 })).toBe("walls")
    expect(seenAt(bedroom, { x: 1, y: 1.8, z: 10 })).toBe("walls")
  })

  it.each(rooms)(
    "hides nothing above the knees behind the walls of %s",
    (map) => {
      const room = build(map)
      for (const other of ["furniture", "doors"]) {
        room.getObjectByName(other)!.visible = false
      }
      for (const spot of spotsIn(innWorld.maps[map].floors)) {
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
    for (const floor of innWorld.maps[map].floors) {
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
    const walls = drawnWalls(innWorld.maps[map])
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

  it("has no gaps where walls meet, but keeps the doorway", () => {
    const hallway = build("hallway")
    // Just outside each corner of the floor
    for (const [x, z] of [
      [0.8, 5.8],
      [25.2, 5.8],
      [25.2, 10.2],
      [0.8, 10.2],
    ]) {
      expect(seenAt(hallway, { x, y: 0.4, z }), `${x}, ${z}`).toBe("walls")
    }
    const bedroom = build("room-1")
    expect(seenAt(bedroom, { x: 5.5, y: 0, z: 10.1 })).toBe("floor")
    expect(seenAt(bedroom, { x: 17.2, y: 0.4, z: 15.2 })).toBe("walls")
    // Beside the bathroom the wall is thicker, and its corner is filled too.
    expect(seenAt(bedroom, { x: 5.2, y: 0.4, z: 15.2 })).toBe("walls")
  })

  it.each(rooms)("never hides anyone's head or chest in %s", (map) => {
    const isSeen = createSight(build(map))
    const { floors } = innWorld.maps[map]
    const spots = spotsIn(floors).filter(
      (spot) => !isStuck(spot, innWorld.maps[map], CONFIG),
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
