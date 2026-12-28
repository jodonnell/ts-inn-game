import { describe, expect, it } from "vitest"
import type { Color, Mesh, ShaderMaterial } from "three"
import { daylightAt } from "@/src/render/daylight"
import { createShine } from "@/src/render/shine"
import { inStorm } from "@/src/render/storm"
import { openingOf } from "@/src/render/windowsAndLamps"
import { quietInn as world } from "../quietInn"

const shine = createShine()
const dustIn = (map: string) =>
  shine.inAir(world.rooms[map]).getObjectByName("dust") as Mesh | undefined
const { uniforms } = dustIn("room-1")!.material as ShaderMaterial
const NONE = { room: 0, sky: 0 }
/** As if the sun came through the haze, but at night. */
const sunnyAt = (hour: number) => {
  const day = daylightAt(hour * 60)
  return hour === 12 ? { ...day, sun: { ...day.sun, strength: 17 } } : day
}
const lightAt = (hour: number, storm = 0) => {
  shine.follow(inStorm(sunnyAt(hour), storm, NONE), 12)
  const { r, g, b } = uniforms.uLight.value as Color
  return r + g + b
}

describe("dust in the light of the sun", () => {
  it("is in every room that has windows, and in no other", () => {
    for (const [map, { windows }] of Object.entries(world.rooms))
      expect(dustIn(map) !== undefined, map).toBe(windows.length > 0)
  })

  it("has motes for each window, in the light that comes in through it", () => {
    const { windows } = world.rooms["room-1"]
    const { geometry } = dustIn("room-1")!
    const openings = geometry.getAttribute("opening")
    const seen = new Set(
      Array.from({ length: openings.count }, (_, i) =>
        openings.getX(i).toFixed(2),
      ),
    )
    expect([...seen].sort()).toEqual(
      windows.map((window) => openingOf(window).from.toFixed(2)).sort(),
    )
  })

  it("is seen while the sun shines in, and neither at night nor in the storm", () => {
    expect(lightAt(12)).toBeGreaterThan(0)
    for (const hour of [0, 3, 5.5, 16, 20, 23]) expect(lightAt(hour)).toBe(0)
    expect(lightAt(12, 1)).toBe(0)
    // Nor in lightning, which would freeze it in the air
    const flash = { room: 1, sky: 1 }
    shine.follow(inStorm(sunnyAt(12), 1, flash), 12)
    expect((uniforms.uLight.value as Color).getHex()).toBe(0)
  })

  it("floats by the time, and stays where it is without one", () => {
    shine.follow(daylightAt(12 * 60), 12)
    expect(uniforms.uSeconds.value).toBe(12)
    shine.follow(daylightAt(12 * 60))
    expect(uniforms.uSeconds.value).toBe(0)
  })

  it("is only light, that nothing is hidden behind", () => {
    const { material } = dustIn("room-1")!
    expect(material).toMatchObject({ transparent: true, depthWrite: false })
  })
})
