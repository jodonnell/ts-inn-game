import { describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three"
import { areaOf } from "@/src/render/areas"
import { makeBed, sleptInBed, stripBed, unmakeBed } from "@/src/render/beds"
import { webShape } from "@/src/render/cobwebs"
import {
  conditionOf,
  GOOD,
  PARTS,
  WORN,
  type Condition,
  type RoomCondition,
} from "@/src/render/condition"
import { furnitureShapes, piecesOf } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { PATTERNS } from "@/src/shared/render/patterns"
import { buildRoom } from "@/src/render/room"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { barePatchesIn } from "@/src/render/barePatches"
import { hangingShapes } from "@/src/render/hangings"
import { MOULDING } from "@/src/render/panelling"
import { doorPlaces, isOutside, RAIL, wallFaces } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { isBroken, type LooseBoard, type Web } from "@/src/sim/disrepair"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { RoomMap } from "@/src/sim/world"

const rooms = Object.entries(innWorld.rooms)
const indoors = rooms.filter(([, { floors }]) =>
  floors.every(({ kind }) => !isOutside(kind)),
)
const SHABBY = [...Object.keys(innWorld.guestRooms), "hallway", "lobby"]

const builtOf = (room: RoomMap, condition?: RoomCondition) =>
  buildRoom(
    room,
    new MeshLambertMaterial(),
    ...([CONFIG, [], undefined, condition] as const),
  )
const build = (room: RoomMap, condition?: RoomCondition) =>
  builtOf(room, condition).group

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
  it("is worn all over the inn for now, but for the bar, which is new", () => {
    for (const [name] of rooms) {
      const condition = conditionOf(name)
      const how = name === innWorld.bar ? "good" : "worn"
      for (const part of PARTS) expect(condition[part], name).toBe(how)
    }
  })

  it.each(rooms)(
    "is drawn both ways in %s, in as many meshes but for what is repaired",
    (_, room) => {
      const [worn, good] = [WORN, GOOD].map((each) =>
        shapesOf(build(room, each)),
      )
      expect(shapesOf(build(room))).toEqual(good)
      for (const shape of [...worn.values()].flat())
        if (!Number.isFinite(shape)) throw new Error("It has a spot nowhere")
      // Cobwebs and broken boards come and go, so they are apart from walls and floors.
      const lasting = [...worn.keys()].filter(
        (name) => !/\/(cobwebs|boards)$/.test(name),
      )
      expect(lasting).toEqual([...good.keys()])
    },
  )

  it("can be made good one part at a time", () => {
    const room = innWorld.rooms["room-1"]
    const [worn, good] = [WORN, GOOD].map((each) => shapesOf(build(room, each)))
    for (const part of PARTS) {
      const mended = shapesOf(build(room, { ...WORN, [part]: "good" }))
      const changed = [...worn.keys()].filter(
        (name) => String(worn.get(name)) !== String(mended.get(name)),
      )
      expect(changed.length, part).toBeGreaterThan(0)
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
  it("are low enough to walk over", () => {
    for (const [name, room] of rooms) {
      if (!room.boards?.some(isBroken)) continue
      const boards = build(room, WORN).getObjectByName("boards") as Mesh
      const { max } = new Box3().setFromObject(boards)
      expect(max.y, name).toBeLessThan(0.1)
      expect(max.y, name).toBeGreaterThan(RUG_HEIGHT)
    }
  })

  it("are flat new ones once they are repaired, and only then", () => {
    const { hallway } = innWorld.rooms
    const { group: built, showDisrepair } = builtOf(hallway, WORN)
    const [first, second] = hallway.boards!.filter(isBroken)
    /** Every corner drawn within a board. */
    const drawnAt = (board: LooseBoard) => {
      const { position } = (built.getObjectByName("boards") as Mesh).geometry
        .attributes
      const { x, z, width, depth } = areaOf(board, CONFIG)
      const inside = new Box3(
        new Vector3(x - 0.02, -1, z - 0.02),
        new Vector3(x + width + 0.02, 1, z + depth + 0.02),
      )
      const corners = Array.from({ length: position.count }, (_, i) =>
        new Vector3().fromBufferAttribute(position, i),
      ).filter((corner) => inside.containsPoint(corner))
      return new Set(corners.map((corner) => corner.toArray().join()))
    }
    const show = (boards: GameState["boards"]) =>
      showDisrepair({ webs: {}, boards })
    const highest = (corners: ReadonlySet<string>) =>
      Math.max(...[...corners].map((corner) => Number(corner.split(",")[1])))
    show({})
    const [broken, other] = [drawnAt(first), drawnAt(second)]
    show({ [first.id]: "mended", [second.id]: { work: 3 } })
    expect(drawnAt(first)).not.toEqual(broken)
    expect(highest(drawnAt(first))).toBeLessThan(RUG_HEIGHT)
    expect(drawnAt(second)).toEqual(other)
    show({})
    expect(drawnAt(first)).toEqual(broken)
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
  const pieces = rooms.flatMap(([, room]) =>
    [...piecesOf(room), ...room.scenery.standing].map((piece) => ({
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
  const boxOf = (room: RoomMap, web: Web) => {
    const shape = webShape(room, web, CONFIG)
    shape.computeBoundingBox()
    return shape.boundingBox!
  }

  it.each(indoors)(
    "hang high on the walls of %s, not across a door",
    (_, room) => {
      const doors = doorPlaces(room, CONFIG)
      for (const web of room.webs ?? []) {
        const { min, max } = boxOf(room, web)
        expect(min.y).toBeGreaterThan(0.9)
        expect(Math.max(max.x - min.x, max.z - min.z)).toBeLessThan(1.3)
        expect(Math.max(max.x - min.x, max.z - min.z)).toBeGreaterThan(0.3)
        const { x, y, facing } = web.on
        const wall = (facing === "south" ? y : x) / CONFIG.unitsPerTile
        for (const door of doors) {
          if (door.facing !== facing || door.wall !== wall) continue
          const [low, high] =
            facing === "south" ? [min.x, max.x] : [min.z, max.z]
          expect(high <= door.from || low >= door.to).toBe(true)
        }
      }
    },
  )

  it.each(indoors)(
    "hang on tall walls in %s, from where they are",
    (_, room) => {
      const tall = wallFaces(room, CONFIG).filter(
        ({ height }) => height > RAIL.bottom + RAIL.height,
      )
      for (const { on } of room.webs ?? []) {
        const [x, z] = [on.x / CONFIG.unitsPerTile, on.y / CONFIG.unitsPerTile]
        const [along, wall] = on.facing === "south" ? [x, z] : [z, x]
        const isThere = tall.some(
          (face) =>
            face.facing === on.facing &&
            face.wall === wall &&
            along >= face.from &&
            along <= face.to,
        )
        expect(isThere).toBe(true)
      }
    },
  )

  it("are gone once they are swept, and hang there again once they are back", () => {
    const room = innWorld.rooms["room-1"]
    const { group: built, showDisrepair } = builtOf(room, WORN)
    const [swept, ...others] = room.webs!
    const isDrawn = (web: Web) => {
      const { min, max } = boxOf(room, web)
      const inside = new Box3(min, max).expandByScalar(1e-4)
      const spot = new Vector3()
      let count = 0
      built.traverse((each) => {
        if (!(each instanceof Mesh) || each.name !== "cobwebs") return
        const { position } = (each.geometry as BufferGeometry).attributes
        const seen = new Set<string>()
        for (let i = 0; i < position.count; i += 1) {
          spot.fromBufferAttribute(position, i)
          if (inside.containsPoint(spot)) seen.add(spot.toArray().join())
        }
        count += seen.size
      })
      return count > 20
    }
    const alone = room.webs!.filter(
      (web) =>
        web === swept || !boxOf(room, web).intersectsBox(boxOf(room, swept)),
    )
    expect(alone.length).toBeGreaterThan(1)
    const drawn = () => alone.filter(isDrawn).map(({ id }) => id)
    const all = alone.map(({ id }) => id)
    expect(drawn()).toEqual(all)
    showDisrepair({
      webs: { [swept.id]: { backAt: 9 }, [others[0].id]: { work: 3 } },
      boards: {},
    })
    expect(drawn()).toEqual(all.filter((id) => id !== swept.id))
    showDisrepair({ webs: {}, boards: {} })
    expect(drawn()).toEqual(all)
  })

  it("hang across the corner of both tall walls, with a spider", () => {
    for (const name of SHABBY) {
      const room = innWorld.rooms[name]
      const { min, max } = boxOf(
        room,
        room.webs!.find(({ kind }) => kind === "corner")!,
      )
      expect(max.x - min.x, name).toBeGreaterThan(0.3)
      expect(max.z - min.z, name).toBeGreaterThan(0.3)
    }
  })
})
