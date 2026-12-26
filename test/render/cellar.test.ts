import { Light, Mesh, MeshLambertMaterial, PointLight } from "three"
import { describe, expect, it } from "vitest"
import { areaOf } from "@/src/render/areas"
import { barePatchesIn } from "@/src/render/barePatches"
import { buildRoom } from "@/src/render/room"
import { depthOf, toStanding } from "@/src/render/stairs"
import { lampSpots } from "@/src/render/windowsAndLamps"
import { WALL_HEIGHT } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { middleOf } from "@/src/sim/world"
import { at as clockTo, DAY, HOUR } from "../sim/saturday"
import { coversOf, createSight, seenAt } from "../shared/render/looking"
import { at, game, sceneOf } from "./shownInn"

/*
 * What the cellar looks like.
 */

const CELLAR = world.cellar!
const room = world.rooms[CELLAR]
const built = buildRoom(room, new MeshLambertMaterial()).group
const floor = areaOf(room.floors[0], CONFIG)
/** How much lower its floor is than its door */
const deep = depthOf(room)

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
    expect(bulb.y).toBeGreaterThan(1.5 - deep)
    expect(bulb.y).toBeLessThan(WALL_HEIGHT - deep)
  })

  it("has its stairs in sight, from the door down to the floor, and who is on them", () => {
    const { landing, steps } = room.descent!
    const { y } = middleOf(steps)
    const isClear = createSight(built)
    const end = steps.x + steps.width + CONFIG.unitsPerTile
    for (let x = landing.x + CONFIG.unitsPerTile; x <= end; x += 800) {
      const place = { x, y }
      const name = x >= steps.x + steps.width ? "floor" : "stairs"
      expect(seenAt(built, toStanding(world, place, -0.02)), `${x}`).toBe(name)
      for (const up of [0.4, 0.9, 1.5])
        expect(isClear(toStanding(world, place, up)), `${x}, ${up}`).toBe(true)
    }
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
