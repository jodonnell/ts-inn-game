import { describe, expect, it } from "vitest"
import { Box3, Group, MeshBasicMaterial, Vector3, type Mesh } from "three"
import { createCamera } from "@/src/shared/render/camera"
import { buildRoom } from "@/src/render/room"
import { toSpace } from "@/src/shared/render/space"
import { WALL_HEIGHT } from "@/src/render/view"
import { buildWallThings, lampSpots } from "@/src/render/windowsAndLamps"
import { frontPanes } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { coversOf, isInSight, seenAt } from "../shared/render/looking"

const plain = new MeshBasicMaterial()
const rooms = Object.entries(innWorld.rooms)

const glass = new MeshBasicMaterial()

const builtOf = (map: string) =>
  buildRoom(innWorld.rooms[map], plain, CONFIG, [], glass)
/** A room with what hangs on its walls. */
const build = (map: string, built = builtOf(map)) => {
  const room = innWorld.rooms[map]
  return new Group().add(
    built.group,
    buildWallThings(room, { solid: plain, pane: glass, shade: plain }),
  )
}

describe("what hangs on the walls", () => {
  it.each(rooms)("has nothing in front of the windows of %s", (map, room) => {
    const scene = build(map)
    for (const { x, y, facing, width, sill } of room.windows) {
      // Beside the bars in the middle
      for (const along of [-0.3, -0.12, 0.12, 0.3]) {
        const by = along * width
        const spot = facing === "south" ? { x: x + by, y } : { x, y: y + by }
        for (const up of [0.1, 0.6]) {
          const at = toSpace(spot, sill + up)
          const towardsRoom =
            facing === "south"
              ? { ...at, z: at.z + 0.02 }
              : { ...at, x: at.x + 0.02 }
          expect(seenAt(scene, towardsRoom), `${along}, ${up}`).toBe("panes")
        }
      }
    }
  })

  it("shows the weather through the glass of the front door, which opens with it", () => {
    const built = builtOf("lobby")
    const scene = build("lobby", built)
    const { x, y, width } = innWorld.rooms.lobby.frontDoor!
    const middle = { x: x + width / 2, y }
    for (const side of [-1, 1]) {
      const pane = {
        ...middle,
        x: middle.x + side * 0.33 * CONFIG.unitsPerTile,
      }
      const at = (height: number) => {
        const spot = toSpace(pane, height)
        return seenAt(scene, { ...spot, z: spot.z + 0.05 })
      }
      // In three lights
      const [{ bottom, top }] = frontPanes({ middle: 0 })
      const tall = top - bottom
      for (const share of [1 / 6, 1 / 2, 5 / 6])
        expect(at(bottom + share * tall)).toBe("panes")
      // Its bars, through their middles, and its panel and rim are of its leaf.
      const bars = [1 / 3, 2 / 3].map((share) => bottom + share * tall + 0.017)
      for (const height of [0.4, ...bars, top]) {
        expect(at(height), `${height}`).toBe("leaf")
      }
    }
    const panes = built.group.getObjectByName("door lobby/street")!
    expect(panes.getObjectByName("panes")).toBeDefined()
    const { lobby: room } = innWorld.rooms
    built.showDoors({ "lobby/street": true })
    // Open, it shows the street: neither its glass nor its leaf is in the way.
    const open = toSpace(middle, 1.1)
    expect(["panes", "leaf"]).not.toContain(
      seenAt(scene, { ...open, z: open.z + 0.05 }),
    )
    expect(room.doors.some(({ id }) => id === "lobby/street")).toBe(true)
  })

  it("has a lantern to each side of the front door: a cage with a light in it", () => {
    const { frontDoor, lamps } = innWorld.rooms.lobby
    const middle = frontDoor!.x + frontDoor!.width / 2
    const lanterns = lamps.filter(({ kind }) => kind === "lantern")
    expect(lanterns.map(({ x }) => x - middle)).toEqual([
      -CONFIG.unitsPerTile,
      CONFIG.unitsPerTile,
    ])
    const scene = build("lobby")
    lampSpots(innWorld.rooms.lobby).forEach(({ x, y, z }, i) => {
      const { kind } = innWorld.rooms.lobby.lamps[i]
      // Closed below, where other lamps shine down
      const under = [-0.12, -0.15, -0.18].map((up) =>
        seenAt(scene, { x, y: y + up, z }),
      )
      expect(under.includes("lamps"), kind).toBe(kind === "lantern")
    })
  })

  it("has a lamp on a post in the street, over everyone's head, lit at its top", () => {
    const { street } = innWorld.rooms
    const posts = street.lamps.filter(({ kind }) => kind === "street")
    expect(posts).toHaveLength(1)
    const [spot] = lampSpots(street)
    expect(spot.y).toBeGreaterThan(1.5)
    const scene = build("street")
    // Its post goes down to the ground, in front of the low wall.
    for (const up of [0.2, 0.8, 1.4]) {
      expect(seenAt(scene, { x: spot.x, y: up, z: spot.z + 0.02 })).toBe(
        "lamps",
      )
    }
  })

  it.each(rooms)("has every lamp of %s in sight", (map, room) => {
    const scene = build(map)
    const spots = lampSpots(room)
    expect(spots).toHaveLength(room.lamps.length)
    for (const spot of spots) expect(seenAt(scene, spot)).toBe("shades")
  })

  it.each(rooms)("has an arm to see over every bulb of %s", (map, room) => {
    const scene = build(map)
    for (const [i, { x, y, z }] of lampSpots(room).entries()) {
      // A candle stands on its table.
      if (room.lamps[i].kind === "candle") continue
      const seen = [0.14, 0.18, 0.22, 0.26].map((up) =>
        seenAt(scene, { x, y: y + up, z }),
      )
      expect(seen).toContain("lamps")
    }
  })

  it.each(rooms)("hides no door and no key of %s", (map, room) => {
    const scene = build(map)
    const { frontDoor } = room
    for (const door of room.doors) {
      const { x, y, width, height, facing } = door
      // The ones on the right and in front stand open in low walls, which
      // have nothing hung on them.
      if (facing === "west" || facing === "north") continue
      for (const share of [0.22, 0.5, 0.78]) {
        for (const up of [0.2, 0.9, 1.5]) {
          const at =
            facing === "east"
              ? toSpace({ x, y: y + height * share }, up)
              : toSpace({ x: x + width * share, y }, up)
          const name = seenAt(scene, at)
          // Doors have leaves of their own, which turn, in their frames. The
          // front door has glass in its own.
          const isFront =
            frontDoor !== undefined &&
            door.x === frontDoor.x &&
            door.y === frontDoor.y
          const own = isFront ? ["doors", "leaf", "panes"] : ["doors", "leaf"]
          expect(own).toContain(name)
        }
      }
    }
    for (const { keySlot } of Object.values(innWorld.guestRooms)) {
      if (keySlot.room !== map) continue
      const { y } = innWorld.rooms[map]
      const middle = {
        x: keySlot.x + keySlot.width / 2,
        y: y + 4 * CONFIG.unitsPerTile,
      }
      const before = y / CONFIG.unitsPerTile + 4.2
      expect(isInSight(scene, { ...toSpace(middle, 1.2), z: before })).toBe(
        true,
      )
    }
  })

  it.each(rooms)("stays flat against the walls of %s", (_, room) => {
    const things = buildWallThings(room, {
      solid: plain,
      pane: plain,
      shade: plain,
    })
    things.updateMatrixWorld()
    const reach = 0.5
    for (const mesh of things.children) {
      expect(new Box3().setFromObject(mesh).max.y).toBeLessThan(WALL_HEIGHT)
    }
    // So nobody walks through one, as they are a body's half from any wall. The bare bulb of
    // the cellar hangs over people's heads, and the candles of the bar are on its tables.
    if (room.lamps.some(({ kind }) => kind === "bare" || kind === "candle"))
      return
    for (const { x, z } of lampSpots(room)) {
      const distance = Math.min(
        ...room.walls.map((wall) => {
          const start = toSpace(wall, 0, CONFIG)
          const end = toSpace(
            { x: wall.x + wall.width, y: wall.y + wall.height },
            0,
            CONFIG,
          )
          return Math.max(x - end.x, z - end.z, start.x - x, start.z - z)
        }),
      )
      expect(distance).toBeGreaterThan(0)
      expect(distance).toBeLessThan(reach)
    }
  })

  it("has a globe of glass round the bulb of each lamp in the hallway", () => {
    const things = build("hallway").children[1]
    const { geometry } = things.getObjectByName("shades") as Mesh
    const places = geometry.getAttribute("position")
    for (const spot of lampSpots(innWorld.rooms.hallway)) {
      const glass = Array.from({ length: places.count }, (_, i) =>
        new Vector3().fromBufferAttribute(places as never, i),
      ).filter(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < 0.3)
      const { min, max } = new Box3().setFromPoints(glass)
      // Around its bulb: the camera sees none of its back, which isn't there.
      const middle = new Vector3(spot.x, (min.y + max.y) / 2, spot.z)
      expect(Math.abs(middle.y - spot.y)).toBeLessThan(0.05)
      // As far out on every side
      const outs = glass.map((point) => point.distanceTo(middle))
      expect(Math.max(...outs) - Math.min(...outs)).toBeLessThan(0.01)
    }
  })

  it("has lamps of brass, which shines more than anything painted", () => {
    const things = build("hallway").children[1]
    const glossOf = (name: string) =>
      coversOf((things.getObjectByName(name) as Mesh).geometry).map(
        ({ gloss }) => gloss,
      )
    expect(Math.min(...glossOf("lamps"))).toBeGreaterThan(1)
    const [painted] = glossOf("windows")
    expect(painted).toBeGreaterThan(0)
    expect(painted).toBeLessThan(1)
  })

  it("has no triangles that the camera only sees from behind", () => {
    const things = build("hallway")
    const towards = createCamera().position.normalize()
    const parts = ["windows", "lamps", "shades", "hangings", "rugs"]
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
    const counts = parts.map((name) => {
      const mesh = things.getObjectByName(name) as Mesh
      const places = mesh.geometry.getAttribute("position")
      for (let i = 0; i < places.count; i += 3) {
        ;[a, b, c].forEach((at, by) =>
          at.fromBufferAttribute(places as never, i + by),
        )
        const front = b.clone().sub(a).cross(c.clone().sub(a))
        expect(front.dot(towards), name).toBeGreaterThan(-1e-9)
      }
      // They cast no shadow that the other side would be needed for.
      expect(mesh.castShadow, name).toBe(false)
      return places.count / 3
    })
    const [windows, lamps, shades] = counts
    const { windows: panes, lamps: bulbs } = innWorld.rooms.hallway
    const each = (windows + lamps + shades) / (panes.length + bulbs.length)
    expect(each).toBeLessThan(500)
  })

  it("is named for what it shows, and can be drawn before it is in view", () => {
    const things = buildWallThings(innWorld.rooms.hallway, {
      solid: plain,
      pane: plain,
      shade: plain,
    })
    expect(things.children.map(({ name }) => name).sort()).toEqual([
      "lamps",
      "panes",
      "shades",
      "windows",
    ])
    for (const mesh of things.children) expect(mesh.frustumCulled).toBe(false)
  })
})
