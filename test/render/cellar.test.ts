import { Light, Mesh, MeshLambertMaterial, PointLight } from "three"
import { describe, expect, it } from "vitest"
import { areaOf } from "@/src/render/areas"
import { barePatchesIn } from "@/src/render/barePatches"
import { buildRoom } from "@/src/render/room"
import { lampSpots } from "@/src/render/windowsAndLamps"
import { WALL_HEIGHT } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { at as clockTo, DAY, HOUR } from "../sim/saturday"
import { coversOf, seenAt } from "./looking"
import { at, game, sceneOf } from "./shownInn"

/*
 * What the cellar looks like.
 */

const CELLAR = world.cellar!
const room = world.rooms[CELLAR]
const built = buildRoom(room, new MeshLambertMaterial()).group
const floor = areaOf(room.floors[0], CONFIG)

describe("the room", () => {
  it("has walls of stone, with no plaster, paper or panels", () => {
    const { geometry } = built.getObjectByName("walls") as Mesh
    const patterns = new Set(coversOf(geometry).map(({ pattern }) => pattern))
    expect(patterns).toContain("cobbles")
    for (const other of ["plaster", "stained", "wallpaper", "boards"] as const)
      expect(patterns).not.toContain(other)
  })

  it("has one bare bulb, which hangs over the middle of it, out of everybody's way", () => {
    const [bulb, ...more] = lampSpots(room)
    expect(more).toEqual([])
    const off = [
      (bulb.x - floor.x) / floor.width,
      (bulb.z - floor.z) / floor.depth,
    ]
    for (const share of off) {
      expect(share).toBeGreaterThan(0.25)
      expect(share).toBeLessThan(0.75)
    }
    expect(bulb.y).toBeGreaterThan(1.5)
    expect(bulb.y).toBeLessThan(WALL_HEIGHT)
  })

  it("has steps right before its door, too low to hide anybody's feet", () => {
    const door = areaOf(room.doors[0], CONFIG)
    const middle = door.x + door.width / 2
    for (const away of [0.2, 0.5, 0.8])
      expect(
        seenAt(built, { x: middle, y: 0.03, z: floor.z + away }),
        `${away}`,
      ).toBe("steps")
    expect(
      seenAt(built, { x: middle, y: 0.03, z: floor.z + floor.depth / 2 }),
    ).toBe("floor")
    const { geometry } = built.getObjectByName("steps") as Mesh
    geometry.computeBoundingBox()
    expect(geometry.boundingBox!.max.y).toBeLessThan(0.1)
  })
})

describe("the light down there", () => {
  const inside = at("cellar", 7, 5)
  const lightAt = (hour: number, changes = {}) => {
    const start = game({ ann: inside }, { playFrom: 0, ...changes })
    const inn = sceneOf(clockTo(start, DAY + hour * HOUR))
    const lights: Light[] = []
    inn.scene.traverse((each) => {
      if (each instanceof Light && each.intensity > 0) lights.push(each)
    })
    const sum = (all: readonly Light[]) =>
      all.reduce((total, { intensity }) => total + intensity, 0)
    const isLamp = (light: Light) => light instanceof PointLight
    return {
      lamp: sum(lights.filter(isLamp)),
      around: sum(lights.filter((light) => !isLamp(light))),
    }
  }

  it("is that of the bulb at any hour, as no window lets the day in", () => {
    const night = lightAt(23)
    expect(night.lamp).toBeGreaterThan(0)
    const noon = lightAt(12.5)
    expect(noon.lamp).toBeCloseTo(night.lamp)
    expect(noon.around).toBeCloseTo(night.around)
  })

  it("is none of its own while the power is out", () => {
    const noon = clockTo(game({}, { playFrom: 0 }), DAY + 12.5 * HOUR)
    const out = noon.step - 20 * CONFIG.stepsPerSecond
    expect(lightAt(12.5, { power: { out, work: 0 } }).lamp).toBe(0)
  })
})

it("has no plaster to come off its walls", () => {
  expect(barePatchesIn(room, CONFIG)).toEqual([])
})
