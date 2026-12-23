import { describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  type BufferGeometry,
  type Object3D,
} from "three"
import { areaOf, inset, overlap } from "@/src/render/areas"
import { makeBed, sleptInBed, stripBed, unmakeBed } from "@/src/render/beds"
import { cobwebsIn } from "@/src/render/cobwebs"
import {
  conditionOf,
  GOOD,
  PARTS,
  WORN,
  type Condition,
  type RoomCondition,
} from "@/src/render/condition"
import { furnitureShapes } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { looseBoardsIn } from "@/src/render/looseBoards"
import { PATTERNS } from "@/src/render/patterns"
import { buildRoom } from "@/src/render/room"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { barePatchesIn } from "@/src/render/barePatches"
import { hangingShapes } from "@/src/render/hangings"
import { MOULDING } from "@/src/render/panelling"
import { doorPlaces, isOutside, RAIL } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { RoomMap } from "@/src/sim/world"

const rooms = Object.entries(innWorld.rooms)
const indoors = rooms.filter(([, { floors }]) =>
  floors.every(({ kind }) => !isOutside(kind)),
)
const SHABBY = [...Object.keys(innWorld.guestRooms), "hallway", "lobby"]

const build = (room: RoomMap, condition?: RoomCondition) =>
  buildRoom(
    room,
    new MeshLambertMaterial(),
    ...([CONFIG, [], undefined, condition] as const),
  )

/** What each mesh of a room is made of, by its name. */
const shapesOf = (built: Object3D) => {
  const shapes = new Map<string, readonly number[]>()
  built.traverse((each) => {
    if (!(each instanceof Mesh)) return
    const { position, color, surface } = each.geometry.attributes
    const parts = [position, color, surface].flatMap((attribute) =>
      attribute ? [...attribute.array] : [],
    )
    shapes.set(`${each.parent!.name}/${each.name}`, parts)
  })
  return shapes
}

describe("how each part of a room is kept", () => {
  it("is worn all over the inn for now", () => {
    for (const [name] of rooms) {
      const condition = conditionOf(name)
      for (const part of PARTS) expect(condition[part], name).toBe("worn")
    }
  })

  it.each(rooms)("is drawn both ways in %s, in as many meshes", (_, room) => {
    const [worn, good] = [WORN, GOOD].map((each) => shapesOf(build(room, each)))
    expect(shapesOf(build(room))).toEqual(good)
    for (const shape of [...worn.values()].flat())
      if (!Number.isFinite(shape)) throw new Error("It has a spot nowhere")
    expect([...worn.keys()]).toEqual([...good.keys()])
  })

  it("can be made good one part at a time", () => {
    const room = innWorld.rooms["room-1"]
    const [worn, good] = [WORN, GOOD].map((each) => shapesOf(build(room, each)))
    for (const part of PARTS) {
      const mended = shapesOf(build(room, { ...WORN, [part]: "good" }))
      const changed = [...worn.keys()].filter(
        (name) => String(worn.get(name)) !== String(mended.get(name)),
      )
      expect(changed.length, part).toBeGreaterThan(0)
      // Cobwebs are drawn along with the walls they hang on.
      if (part !== "cobwebs" && part !== "walls")
        for (const name of changed)
          expect(mended.get(name), `${part}: ${name}`).toEqual(good.get(name))
    }
  })

  it("is what the whole inn is built by", () => {
    const asked = new Set<string>()
    createInnScene(innWorld, CONFIG, {}, undefined, (name) => {
      asked.add(name)
      return GOOD
    })
    expect(asked).toEqual(new Set(rooms.map(([name]) => name)))
  })
})

describe("the loose boards of a floor", () => {
  it.each(SHABBY)("are a few of those in %s, clear of all else", (name) => {
    const room = innWorld.rooms[name]
    const boards = looseBoardsIn(room, CONFIG)
    expect(boards.length).toBeGreaterThanOrEqual(3)
    const inTheWay = [
      ...room.walls,
      ...room.furniture,
      ...room.fixtures,
      ...room.scenery.rugs,
      ...room.scenery.standing,
      // Nothing that lies about is over a hole, nor is it hard to see there.
      ...room.litter.flatMap((thing) =>
        (thing.landsAt ?? []).map((at) => ({ ...thing, ...at })),
      ),
    ].map((each) => areaOf(each, CONFIG))
    const floors = room.floors.map((floor) => areaOf(floor, CONFIG))
    for (const { area } of boards) {
      expect(floors.some((floor) => !!overlap(area, floor))).toBe(true)
      for (const other of inTheWay)
        expect(overlap(area, other), JSON.stringify(area)).toBeNull()
    }
    boards.forEach(({ area }, i) => {
      for (const other of boards.slice(i + 1))
        expect(overlap(inset(area, -0.1), other.area)).toBeNull()
    })
    // Not all in the same way
    expect(new Set(boards.map(({ kind }) => kind)).size).toBeGreaterThan(1)
  })

  it("aren't on tiles or stones", () => {
    for (const [name, room] of rooms) {
      const isBoarded = room.floors.some(
        ({ kind }) => !["bathroom", "street"].includes(kind),
      )
      if (!isBoarded) expect(looseBoardsIn(room, CONFIG), name).toEqual([])
    }
  })

  it("are low enough to walk over", () => {
    for (const [name, room] of rooms) {
      const floor = build(room, WORN).getObjectByName("floor") as Mesh
      const { max } = new Box3().setFromObject(floor)
      expect(max.y, name).toBeLessThan(0.1)
      expect(max.y, name).toBeGreaterThan(RUG_HEIGHT)
    }
  })
})

describe("the walls of a worn room", () => {
  it.each(SHABBY)(
    "have some of their plaster gone in %s, in the open",
    (name) => {
      const room = innWorld.rooms[name]
      const patches = barePatchesIn(room, CONFIG)
      expect(patches.length).toBeGreaterThan(0)
      const { windows, lamps, scenery } = room
      const tile = CONFIG.unitsPerTile
      const onWall = [
        ...windows.map(({ width, ...at }) => ({ ...at, half: width / 2 })),
        ...scenery.hanging.map(({ width, ...at }) => ({
          ...at,
          half: width / 2,
        })),
        ...lamps.map((at) => ({ ...at, half: 0 })),
      ]
      for (const { facing, wall, from, to, bottom, top } of patches) {
        expect(bottom).toBeGreaterThan(RAIL.bottom + RAIL.height)
        expect(top).toBeLessThan(MOULDING)
        for (const { x, y, half, ...other } of onWall) {
          const [along, at] = facing === "south" ? [x, y] : [y, x]
          if (other.facing !== facing || Math.abs(at / tile - wall) > 0.01)
            continue
          const isClear =
            to <= (along - half) / tile || from >= (along + half) / tile
          expect(isClear, JSON.stringify({ from, to, along })).toBe(true)
        }
        for (const door of doorPlaces(room, CONFIG)) {
          if (door.facing !== facing || door.wall !== wall) continue
          expect(to <= door.from || from >= door.to).toBe(true)
        }
      }
    },
  )

  it("have their pictures askew, but never by much", () => {
    const spots = (condition: Condition) => {
      const { hallway } = innWorld.rooms
      const picture = hallway.scenery.hanging.find(
        ({ kind }) => kind === "landscape",
      )!
      const only = {
        ...hallway,
        scenery: { ...hallway.scenery, hanging: [picture] },
      }
      return hangingShapes(only, only, condition).map((shape) => {
        shape.computeBoundingBox()
        return shape.boundingBox!
      })
    }
    const [good, worn] = [spots("good"), spots("worn")]
    expect(worn.length).toBe(good.length)
    const moved = good.map((box, i) => box.min.distanceTo(worn[i].min))
    expect(Math.max(...moved)).toBeGreaterThan(0.02)
    expect(Math.max(...moved)).toBeLessThan(0.15)
  })
})

describe("furniture that is worn", () => {
  const boxOf = (shapes: readonly BufferGeometry[]) => {
    const box = new Box3()
    for (const shape of shapes) {
      shape.computeBoundingBox()
      box.union(shape.boundingBox!)
    }
    return box
  }
  const pieces = rooms.flatMap(([, { furniture, scenery }]) =>
    [...furniture, ...scenery.standing].map((piece) => ({
      kind: piece.kind,
      area: areaOf(piece, CONFIG),
    })),
  )

  it("is as high as when it was good, so that things stand on it", () => {
    for (const { kind, area } of pieces) {
      const [worn, good] = (["worn", "good"] as const).map((condition) =>
        boxOf(furnitureShapes(kind, area, condition)),
      )
      expect(Math.abs(worn.max.y - good.max.y), kind).toBeLessThan(0.01)
      expect(worn.min.y, kind).toBeGreaterThan(-0.01)
      // Nobody walks into it where it wasn't before.
      const more = good.clone().expandByScalar(0.12)
      expect(more.containsBox(worn), kind).toBe(true)
    }
  })

  it("has its cloth faded, and not only its wood", () => {
    const { kind, area } = pieces.find((piece) => piece.kind === "settee")!
    const patternsIn = (condition: Condition) =>
      new Set(
        furnitureShapes(kind, area, condition).map(
          (shape) => PATTERNS[shape.getAttribute("surface").getZ(0)],
        ),
      )
    expect(patternsIn("good")).not.toContain("threadbare")
    expect(patternsIn("worn")).toContain("threadbare")
  })

  it("leaves alone what is to be used or cleaned", () => {
    for (const { kind, area } of pieces) {
      if (!["bin", "can", "dumpster", "rail", "toilet"].includes(kind)) continue
      const [worn, good] = (["worn", "good"] as const).map((condition) =>
        furnitureShapes(kind, area, condition).map((shape) => [
          ...shape.getAttribute("color").array,
        ]),
      )
      expect(worn, kind).toEqual(good)
    }
  })

  it.each([
    ["made", makeBed],
    ["unmade", unmakeBed],
    ["stripped", stripBed],
    ["slept in", sleptInBed],
  ])("has a bed that is %s take as much room as a good one", (_, bed) => {
    const area = { x: 1, z: 2, width: 2, depth: 2 }
    const [worn, good] = (["worn", "good"] as const).map((condition) =>
      bed(area, { condition }),
    )
    const [of, as] = [boxOf([worn]), boxOf([good])]
    expect(of.max.y).toBeCloseTo(as.max.y, 5)
    expect(as.expandByScalar(0.12).containsBox(of)).toBe(true)
    expect(String(worn.getAttribute("color").array)).not.toBe(
      String(good.getAttribute("color").array),
    )
  })
})

describe("cobwebs", () => {
  it.each(indoors)("hang high in the corners of %s", (_, room) => {
    const webs = cobwebsIn(room, CONFIG)
    expect(webs.length).toBeGreaterThan(0)
    const doors = doorPlaces(room, CONFIG)
    for (const { shape, at } of webs) {
      shape.computeBoundingBox()
      const { min, max } = shape.boundingBox!
      expect(min.y).toBeGreaterThan(0.9)
      expect(Math.max(max.x - min.x, max.z - min.z)).toBeLessThan(1.3)
      // Not across a door
      for (const { facing, wall, from, to } of doors) {
        if (at.facing !== facing || at.wall !== wall) continue
        const [low, high] = facing === "south" ? [min.x, max.x] : [min.z, max.z]
        expect(high <= from || low >= to).toBe(true)
      }
    }
  })

  it("hang across the corner of both tall walls, with a spider", () => {
    for (const name of SHABBY) {
      const room = innWorld.rooms[name]
      const { x, z } = areaOf(
        room.floors.toSorted(
          (one, other) => one.x + one.y - other.x - other.y,
        )[0],
        CONFIG,
      )
      const isAcross = cobwebsIn(room, CONFIG).some(({ shape }) => {
        shape.computeBoundingBox()
        const { min, max } = shape.boundingBox!
        return (
          Math.hypot(min.x - x, min.z - z) < 0.1 &&
          max.x - min.x > 0.3 &&
          max.z - min.z > 0.3
        )
      })
      expect(isAcross, name).toBe(true)
    }
  })

  it("are never far along a wall, however long it is", () => {
    const room = innWorld.rooms.hallway
    const alongBack = cobwebsIn(room, CONFIG)
      .filter(({ at }) => at.facing === "south")
      .map(({ at }) => at.along)
      .toSorted((one, other) => one - other)
    expect(alongBack.length).toBeGreaterThan(3)
    alongBack.slice(1).forEach((along, i) => {
      expect(along - alongBack[i]).toBeLessThan(14)
    })
  })

  it("are nowhere out of doors", () => {
    expect(cobwebsIn(innWorld.rooms.street, CONFIG)).toEqual([])
  })
})
