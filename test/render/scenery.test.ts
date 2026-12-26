import { describe, expect, it } from "vitest"
import {
  Box3,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
  type BufferGeometry,
} from "three"
import { HIDDEN_PER_HEIGHT } from "@/src/shared/render/camera"
import { TOPS } from "@/src/render/furniture"
import { MANAGER_SUIT } from "@/src/shared/render/clothes"
import { buildRoom } from "@/src/render/room"
import { carpetShapes, RUG_HEIGHT, rugShapes } from "@/src/render/rugs"
import { WALL_HEIGHT } from "@/src/render/view"
import { sharedWalls } from "@/src/render/walls"
import { buildWallThings } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { Hanging, Rect } from "@/src/sim/world"
import { seenAt } from "../shared/render/looking"
import { NO_SCENERY } from "@/src/sim/buildWorld"

const TILE = CONFIG.unitsPerTile
const plain = new MeshBasicMaterial()
/** All that have any: the cellar has nothing but junk. */
const rooms = Object.entries(innWorld.rooms).filter(
  ([name]) => name !== innWorld.cellar,
)

const meshOf = (group: Group, name: string) => {
  const found = group.getObjectByName(name) as Mesh | undefined
  if (!found) throw new Error(`There is no ${name}`)
  return found
}

/** Every corner of a mesh, in tiles. */
const cornersOf = ({ geometry }: Mesh) => {
  const places = geometry.getAttribute("position")
  return Array.from({ length: places.count }, (_, i) =>
    new Vector3().fromBufferAttribute(places as never, i),
  )
}

const tilesOf = ({ x, y, width, height }: Rect) => ({
  ...{ west: x / TILE, east: (x + width) / TILE },
  ...{ north: y / TILE, south: (y + height) / TILE },
})

/** How wide each stretch of one colour is, from one point to another. */
const stretches = (
  shapes: readonly BufferGeometry[],
  from: readonly [number, number],
  to: readonly [number, number],
) => {
  const meshes = shapes.map((shape) => new Mesh(shape, plain))
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const steps = Math.round(length / 0.005)
  const runs: { color: string; width: number }[] = []
  for (let i = 1; i < steps; i += 1) {
    const [x, z] = [0, 1].map(
      (axis) => from[axis] + ((to[axis] - from[axis]) * i) / steps,
    )
    const down = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0))
    const [hit] = down.intersectObjects(meshes)
    if (!hit) continue
    const colors = (hit.object as Mesh).geometry.getAttribute("color")
    const color = new Color()
      .fromBufferAttribute(colors as never, hit.face!.a)
      .getHexString()
    const last = runs.at(-1)
    if (last?.color === color) last.width += 0.005
    else runs.push({ color, width: 0.005 })
  }
  return runs
}

describe("rugs", () => {
  it.each(rooms)("lie flat in their places in %s", (map, { scenery }) => {
    const room = buildRoom(innWorld.rooms[map], plain).group
    const rugs = meshOf(room, "rugs")
    // Too low to be seen as more than a rug, or to hide what lies on it
    expect(RUG_HEIGHT).toBeLessThan(0.02)
    const places = scenery.rugs.map(tilesOf)
    for (const { x, y, z } of cornersOf(rugs)) {
      expect(y).toBeGreaterThan(0)
      expect(y).toBeLessThanOrEqual(RUG_HEIGHT + 1e-6)
      const isInPlace = places.some(
        ({ west, east, north, south }) =>
          x > west - 1e-4 &&
          x < east + 1e-4 &&
          z > north - 1e-4 &&
          z < south + 1e-4,
      )
      expect(isInPlace, `${x}, ${z}`).toBe(true)
    }
    for (const { west, north } of places) {
      // A table may stand in the middle of one.
      const corner = { x: west + 0.3, z: north + 0.3 }
      expect(seenAt(room, { ...corner, y: 0 })).toBe("rugs")
    }
    expect(rugs.castShadow).toBe(false)
    expect(rugs.receiveShadow).toBe(true)
  })

  it.each(["runner", "rug", "kilim"] as const)(
    "have no line on a %s too thin for a pixel",
    (kind) => {
      const area = { x: 0, z: 0, width: 5.2, depth: 1.2 }
      const shapes = rugShapes(kind, area)
      const across = [0.9, 2.1, 3.7].map((x) =>
        // Through its border, into its field
        stretches(shapes, [x, 0], [x, 0.36]),
      )
      // And at their ends
      const ends = [0.45, 0.75].map((z) => stretches(shapes, [0, z], [0.4, z]))
      for (const runs of [...across, ...ends]) {
        expect(runs.length).toBeGreaterThan(2)
        // It is cut off where it starts and ends.
        const widths = runs.slice(1, -1).map(({ width }) => width)
        expect(Math.min(...widths), JSON.stringify(runs)).toBeGreaterThan(0.054)
      }
    },
  )
})

describe("the felt of rugs", () => {
  const area = { x: 0, z: 0, width: 5.2, depth: 1.6 }
  const isGold = (color: string) => {
    const { r, g, b } = new Color(`#${color}`)
    return r > 0.4 && g > 1.5 * b
  }

  it.each(["runner", "rug", "kilim", "welcome"] as const)(
    "has two gold lines along the edge of a %s, and none in it",
    (kind) => {
      const runs = stretches(rugShapes(kind, area), [2.6, 0], [2.6, 0.8])
      const gold = runs.map(({ color }) => isGold(color))
      expect(gold).toEqual([false, true, false, true, false])
    },
  )

  it("is burgundy, but for the managers' own", () => {
    const middleOf = (kind: "runner" | "rug" | "kilim") => {
      const runs = stretches(rugShapes(kind, area), [2.6, 0.7], [2.6, 0.8])
      return new Color(`#${runs[0].color}`)
    }
    for (const kind of ["runner", "rug"] as const) {
      const { r, g, b } = middleOf(kind)
      expect(r).toBeGreaterThan(2 * Math.max(g, b))
    }
    expect(middleOf("kilim").g).toBeGreaterThan(middleOf("kilim").b)
  })

  it("is half round to welcome who comes in, straight along their door", () => {
    const wideAt = (z: number) =>
      stretches(rugShapes("welcome", area), [0, z], [area.width, z]).reduce(
        (sum, { width }) => sum + width,
        0,
      )
    expect(wideAt(0.1)).toBeGreaterThan(0.9 * area.width)
    expect(wideAt(0.9 * area.depth)).toBeLessThan(0.6 * area.width)
  })
})

describe("a carpet around a corner", () => {
  const along = { x: 1, z: 5, width: 8, depth: 1.1 }
  const down = { x: 7.9, z: 2, width: 1.1, depth: 3 }
  const shapes = carpetShapes([down, along])
  const { x, z } = { x: 8.45, z: 5.55 }

  it("is one piece, with its border only around the outside", () => {
    // Across one arm, from its border into its field
    const [edge, line] = stretches(shapes, [5, 5], [5, 5.5])
    expect(edge.color).not.toBe(line.color)
    const round = [
      // Where the arms meet, beside the middle of them
      ...stretches(shapes, [x + 0.3, 3], [x + 0.3, 5.8]),
      ...stretches(shapes, [5, z + 0.3], [x + 0.3, z + 0.3]),
    ].map(({ color }) => color)
    expect(round.length).toBeGreaterThan(0)
    expect(round).not.toContain(edge.color)
    expect(round).not.toContain(line.color)
    // And there is one on every side, past the corner too
    for (const [from, to] of [
      [
        [1, 5.3],
        [1.5, 5.3],
      ],
      [
        [9, 5.3],
        [8.5, 5.3],
      ],
      [
        [8.1, 2],
        [8.1, 2.5],
      ],
      [
        [8.1, 6.1],
        [8.1, 5.6],
      ],
      [
        [7.9, 3.1],
        [8.4, 3.1],
      ],
    ] as const) {
      const [first, second] = stretches(shapes, from, to)
      expect([first.color, second.color]).toEqual([edge.color, line.color])
    }
  })

  it("has no line too thin for a pixel", () => {
    for (const at of [1.6, 2.3, 4.9, 6.2]) {
      const runs = stretches(shapes, [at, 5], [at, 5.4])
      expect(runs.length).toBeGreaterThan(2)
      const widths = runs.slice(1, -1).map(({ width }) => width)
      expect(Math.min(...widths), JSON.stringify(runs)).toBeGreaterThan(0.054)
    }
  })

  it("lies as flat as any rug", () => {
    for (const shape of shapes) {
      const { min, max } = new Box3().setFromBufferAttribute(
        shape.getAttribute("position") as never,
      )
      expect(min.y).toBeGreaterThan(0)
      expect(max.y).toBeLessThanOrEqual(RUG_HEIGHT)
    }
  })
})

describe("what else is only there to look at", () => {
  it.each(rooms)("stands in its place in %s", (map, { scenery }) => {
    const room = buildRoom(innWorld.rooms[map], plain).group
    const corners = cornersOf(meshOf(room, "furniture"))
    for (const piece of scenery.standing) {
      const { west, east, north, south } = tilesOf(piece)
      const inPlace = corners.filter(
        ({ x, z }) => x > west && x < east && z > north && z < south,
      )
      const heights = inPlace.map(({ y }) => y)
      expect(Math.max(...heights), piece.kind).toBeGreaterThan(0.4)
      expect(Math.min(...heights), piece.kind).toBeCloseTo(0)
    }
  })

  // Outside, nothing hangs on the street's low walls.
  it.each(rooms.filter(([, { scenery }]) => scenery.hanging.length > 0))(
    "hangs flat on the walls of %s",
    (map, { scenery }) => {
      const room = buildRoom(innWorld.rooms[map], plain).group
      const corners = cornersOf(meshOf(room, "hangings"))
      const places = scenery.hanging.map(({ x, y, facing, width }) => ({
        /** Along the wall, and how far from it. */
        place: ({ x: east, z: south }: Vector3) =>
          facing === "south"
            ? ([east - x / TILE, south - y / TILE] as const)
            : ([south - y / TILE, east - x / TILE] as const),
        half: width / TILE / 2,
      }))
      const found = places.map(() => 0)
      for (const corner of corners) {
        const index = places.findIndex(({ place, half }) => {
          const [along, out] = place(corner)
          // Nobody's body gets nearer to a wall than half a tile.
          return Math.abs(along) < half + 1e-4 && out > -1e-4 && out < 0.2
        })
        expect(index, JSON.stringify(corner)).toBeGreaterThanOrEqual(0)
        found[index] += 1
        expect(corner.y).toBeGreaterThan(0.45)
        expect(corner.y).toBeLessThan(WALL_HEIGHT - 0.07)
      }
      expect(Math.min(...found)).toBeGreaterThan(0)
    },
  )

  it("has nothing hang on walls only in the street", () => {
    const bare = rooms.filter(([, { scenery }]) => scenery.hanging.length === 0)
    expect(bare.map(([map]) => map)).toEqual(["street"])
  })

  it("has the blue jacket that the manager wears on the hooks of their room", () => {
    const here = innWorld.rooms["manager-room"]
    const hanging = here.scenery.hanging.filter(({ kind }) => kind === "jacket")
    expect(hanging).toHaveLength(1)
    const only = { ...here, scenery: { ...NO_SCENERY, hanging } }
    const { geometry } = meshOf(buildRoom(only, plain).group, "hangings")
    const colors = geometry.getAttribute("color")
    const blue = new Color(MANAGER_SUIT.cloth)
    const isBlue = (i: number) =>
      Math.hypot(
        colors.getX(i) - blue.r,
        colors.getY(i) - blue.g,
        colors.getZ(i) - blue.b,
      ) < 1e-3
    const count = Array.from({ length: colors.count }, (_, i) => i).filter(
      isBlue,
    ).length
    expect(count).toBeGreaterThan(colors.count / 4)
  })

  it("has curtains with folds, whose hollows are darker than their ridges", () => {
    const isCurtain = ({ kind, facing }: Hanging) =>
      kind === "curtains" && facing === "south"
    const [, here] = rooms.find(([, { scenery }]) =>
      scenery.hanging.some(isCurtain),
    )!
    const hanging = here.scenery.hanging.filter(isCurtain).slice(0, 1)
    const only = { ...here, scenery: { ...NO_SCENERY, hanging } }
    const { geometry } = meshOf(buildRoom(only, plain).group, "hangings")
    const places = geometry.getAttribute("position")
    const colors = geometry.getAttribute("color")
    /** How far from the wall each colour of the cloth is, on average. */
    const outs = new Map<string, number[]>()
    const wall = hanging[0].y / TILE
    for (let i = 0; i < places.count; i += 1) {
      const color = [colors.getX(i), colors.getY(i), colors.getZ(i)].join()
      const list = outs.get(color) ?? []
      outs.set(color, [...list, places.getZ(i) - wall])
    }
    const [[cloth, ridges], ...others] = [...outs].sort(
      ([, one], [, other]) => other.length - one.length,
    )
    const [r, g, b] = cloth.split(",").map(Number)
    // The same colour, but darker
    const hollows = others.find(([color]) => {
      const [red, green, blue] = color.split(",").map(Number)
      const by = red / r
      return by < 0.9 && Math.hypot(green - by * g, blue - by * b) < 0.02
    })
    expect(hollows).toBeDefined()
    const mean = (list: number[]) =>
      list.reduce((sum, each) => sum + each, 0) / list.length
    expect(mean(hollows![1])).toBeLessThan(mean(ridges))
  })

  it.each(["lobby", "hallway", "room-1"])(
    "has burgundy cloth with gold at the windows of %s",
    (map) => {
      const here = innWorld.rooms[map]
      const hanging = here.scenery.hanging.filter(({ kind }) =>
        ["curtains", "valance"].includes(kind),
      )
      const only = { ...here, scenery: { ...NO_SCENERY, hanging } }
      const colors = meshOf(
        buildRoom(only, plain).group,
        "hangings",
      ).geometry.getAttribute("color")
      const all = Array.from({ length: colors.count }, (_, i) =>
        new Color().fromBufferAttribute(colors as never, i),
      )
      const burgundy = all.filter(({ r, g, b }) => r > 3 * Math.max(g, b))
      expect(burgundy.length).toBeGreaterThan(0.4 * all.length)
      expect(all.some(({ r, g, b }) => r > 0.5 && g > 3 * b)).toBe(true)
    },
  )

  it.each(["landscape", "portrait"] as const)(
    "has no %s in the hallway that is like another",
    (wanted) => {
      const { hallway } = innWorld.rooms
      const all = hallway.scenery.hanging.filter(({ kind }) => kind === wanted)
      expect(all.length).toBeGreaterThan(1)
      const only = { ...hallway, scenery: { ...NO_SCENERY, hanging: all } }
      // As in the game: in a part for each wall it shares with another room
      const shared = sharedWalls(innWorld, "hallway")
      const seen = all.map(() => new Set<string>())
      buildRoom(only, plain, CONFIG, shared).group.traverse((part) => {
        if (part.name !== "hangings") return
        const { geometry } = part as Mesh
        const places = geometry.getAttribute("position")
        const colors = geometry.getAttribute("color")
        for (let i = 0; i < places.count; i += 1) {
          const which = all.findIndex(
            ({ x, width }) =>
              Math.abs(places.getX(i) - x / TILE) < width / TILE / 2,
          )
          const color = [colors.getX(i), colors.getY(i), colors.getZ(i)]
          seen[which]?.add(color.join())
        }
      })
      const looks = seen.map((colors) => [...colors].sort().join(" "))
      expect(looks).not.toContain("")
      expect(new Set(looks).size).toBe(all.length)
    },
  )

  it("needs no shadows of what is flat on the walls", () => {
    const room = buildRoom(innWorld.rooms.hallway, plain).group
    expect(meshOf(room, "hangings").castShadow).toBe(false)
    expect(meshOf(room, "furniture").castShadow).toBe(true)
  })

  // A bedroom has its bathroom behind its left wall, and a bathroom with no
  // window has another bedroom. The street has only low walls.
  it.each(
    rooms.filter(
      ([map, { windows }]) =>
        !(map in innWorld.guestRooms) &&
        !(map.endsWith("-bathroom") && windows.length === 0) &&
        map !== "street",
    ),
  )("hangs over people's hands on the left of %s", (map) => {
    // They hold keys there, right against a wall that faces east.
    const here = innWorld.rooms[map]
    const toEast = here.scenery.hanging.filter(
      ({ facing }) => facing === "east",
    )
    expect(toEast.length).toBeGreaterThan(0)
    const only = { ...here, scenery: { ...NO_SCENERY, hanging: toEast } }
    const heights = cornersOf(
      meshOf(buildRoom(only, plain).group, "hangings"),
    ).map(({ y }) => y)
    expect(Math.min(...heights)).toBeGreaterThan(1.3)
  })

  it.each(rooms.filter(([, { scenery }]) => scenery.onTop.length > 0))(
    "stands on the furniture of %s",
    (map, { scenery }) => {
      const here = innWorld.rooms[map]
      const room = buildRoom(here, plain).group
      const corners = cornersOf(meshOf(room, "ornaments"))
      for (const { x, y, kind } of scenery.onTop) {
        // It is apart, as it shakes: see deskBell.test.ts.
        if (kind === "bell") continue
        const under = [...here.furniture, ...here.scenery.standing].find(
          (piece) =>
            x >= piece.x &&
            y >= piece.y &&
            x <= piece.x + piece.width &&
            y <= piece.y + piece.height,
        )!
        const height = TOPS[under.kind as keyof typeof TOPS]
        const near = corners.filter(
          (at) => Math.hypot(at.x - x / TILE, at.z - y / TILE) < 0.3,
        )
        const bottom = Math.min(...near.map((at) => at.y))
        expect(bottom, kind).toBeCloseTo(height, 2)
      }
    },
  )

  it("leaves a room without any as it is", () => {
    const bare = { ...innWorld.rooms.hallway, scenery: NO_SCENERY }
    const names = buildRoom(bare, plain).group.children.map(({ name }) => name)
    expect(names.sort()).toEqual([
      ...["door hallway/lobby", "door hallway/room-1", "door hallway/room-2"],
      ...["door hallway/room-3", "door hallway/room-4", "door hallway/room-5"],
      "door hallway/supply-closet",
      ...["doors", "floor"],
      // Of the doors in its low walls
      ...["frame", "frame", "frame", "frame", "furniture"],
      ...["opening", "opening", "opening", "walls"],
    ])
  })

  it("has the lamp on the desk glow, with no light of its own", () => {
    const { scenery } = innWorld.rooms.lobby
    const { x, y } = scenery.onTop.find(({ kind }) => kind === "lamp")!
    const things = buildWallThings(innWorld.rooms.lobby, {
      ...{ solid: plain, pane: plain, shade: plain },
    })
    const shade = new Box3().setFromPoints(
      cornersOf(meshOf(things, "shades")).filter(
        (at) => Math.hypot(at.x - x / TILE, at.z - y / TILE) < 0.2,
      ),
    )
    expect(shade.min.y).toBeGreaterThan(TOPS.desk + 0.1)
    const middle = shade.getCenter(new Vector3())
    const scene = new Group().add(
      buildRoom(innWorld.rooms.lobby, plain).group,
      things,
    )
    expect(seenAt(scene, middle)).toBe("shades")
  })

  /** How big what stands there of one kind is, with nothing else on it. */
  const sizeOnTop = (map: string, wanted: string) => {
    const here = innWorld.rooms[map]
    const onTop = here.scenery.onTop.filter(({ kind }) => kind === wanted)
    const only = { ...here, scenery: { ...NO_SCENERY, onTop } }
    return new Box3()
      .setFromObject(meshOf(buildRoom(only, plain).group, "ornaments"))
      .getSize(new Vector3())
  }

  it("has the post and the newspapers lie flat and tidy", () => {
    for (const kind of ["post", "newspapers"]) {
      const { x, y, z } = sizeOnTop("lobby", kind)
      expect(y, kind).toBeLessThan(0.1)
      expect(Math.min(x, z), kind).toBeGreaterThan(0.15)
    }
  })

  it("has a round clock with a mark for every hour", () => {
    const { lobby } = innWorld.rooms
    const hanging = lobby.scenery.hanging.filter(({ kind }) => kind === "clock")
    expect(hanging).toHaveLength(1)
    const only = { ...lobby, scenery: { ...NO_SCENERY, hanging } }
    const { geometry } = meshOf(buildRoom(only, plain).group, "hangings")
    const box = new Box3().setFromBufferAttribute(
      geometry.getAttribute("position") as never,
    )
    const { x, y } = box.getSize(new Vector3())
    expect(x).toBeCloseTo(y, 1)
    expect(x).toBeGreaterThan(0.45)

    // What is dark in each part of the dial's rim, clockwise from the top
    const middle = box.getCenter(new Vector3())
    const clock = new Mesh(geometry, plain)
    const colors = geometry.getAttribute("color")
    const isDark = (share: number) => {
      const [way, out] = [share * 2 * Math.PI, x / 2 - 0.085]
      const before = new Vector3(
        middle.x + out * Math.sin(way),
        middle.y + out * Math.cos(way),
        box.max.z + 1,
      )
      const ray = new Raycaster(before, new Vector3(0, 0, -1))
      return colors.getX(ray.intersectObject(clock)[0].face!.a) < 0.1
    }
    for (let hour = 0; hour < 12; hour += 1) {
      expect(isDark(hour / 12), `${hour}`).toBe(true)
      expect(isDark((hour + 0.5) / 12), `past ${hour}`).toBe(false)
    }
  })

  it("has a dark phone on the manager's nightstand, in front of the mug", () => {
    const here = innWorld.rooms["manager-room"]
    const onTop = here.scenery.onTop.filter(({ kind }) => kind === "phone")
    expect(onTop).toHaveLength(1)
    const only = { ...here, scenery: { ...NO_SCENERY, onTop } }
    const { geometry } = meshOf(buildRoom(only, plain).group, "ornaments")
    const box = new Box3().setFromBufferAttribute(
      geometry.getAttribute("position") as never,
    )
    const size = box.getSize(new Vector3())
    // Flat, and clearly bigger than a key
    expect(size.y).toBeLessThan(0.04)
    expect(Math.max(size.x, size.z)).toBeGreaterThan(0.2)
    const night = here.furniture.find(({ kind }) => kind === "nightstand")!
    const { west, east, north } = tilesOf(night)
    // All of it lies on the board, which is less deep than its tile.
    expect(box.min.x).toBeGreaterThan(west + 0.16)
    expect(box.max.x).toBeLessThan(east - 0.16)
    expect(box.max.z).toBeLessThan(north + 0.58)
    const mug = here.scenery.onTop.find(({ kind }) => kind === "mug")!
    expect(box.min.z).toBeGreaterThan(mug.y / TILE + 0.052)

    const room = buildRoom(here, plain).group
    expect(seenAt(room, box.getCenter(new Vector3()))).toBe("ornaments")
    const colors = geometry.getAttribute("color")
    for (let i = 0; i < colors.count; i += 1) {
      const color = new Color().fromBufferAttribute(colors as never, i)
      expect(color.getHSL({} as never, "srgb").l).toBeLessThan(0.3)
    }
  })

  it("hides no key on its rack", () => {
    const { lobby } = innWorld.rooms
    const scene = buildRoom(lobby, plain).group
    const wall = lobby.y / TILE + 4
    for (const { keySlot } of Object.values(innWorld.guestRooms)) {
      const x = (keySlot.x + keySlot.width / 2) / TILE
      for (const y of [0.9, 1.2, 1.5]) {
        // Right before the wall, as a ray goes that far out over the floor
        const out = 0.1 * HIDDEN_PER_HEIGHT
        expect(seenAt(scene, { x, y, z: wall + out })).toBe("walls")
      }
    }
  })
})
