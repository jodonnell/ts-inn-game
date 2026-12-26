import { describe, expect, it } from "vitest"
import { Box3, Mesh, type ShaderMaterial, type Vector4 } from "three"
import { daylightAt } from "@/src/render/daylight"
import { toSpace } from "@/src/shared/render/space"
import { createSurroundings } from "@/src/render/surroundings"
import { innWorld } from "@/src/sim/rooms"

const { hallway, lobby, street, "room-3": room3 } = innWorld.rooms

describe("what is around the rooms", () => {
  it("goes around every room in view, as each spills light on it", () => {
    const around = createSurroundings([[hallway, room3, lobby]])
    around.moveTo([hallway, room3, lobby])
    const { uniforms } = (around.object as Mesh).material as ShaderMaterial
    const middles = (uniforms.uFloors.value as Vector4[]).map(({ x, y }) =>
      [x, y].map((value) => value.toFixed(2)).join(),
    )
    for (const floor of [hallway, room3, lobby].flatMap(
      ({ floors }) => floors,
    )) {
      const { x, z } = toSpace({
        x: floor.x + floor.width / 2,
        y: floor.y + floor.height / 2,
      })
      expect(middles).toContain([x, z].map((value) => value.toFixed(2)).join())
    }
  })

  it("rains on the street, which is outside, while it is in view", () => {
    const around = createSurroundings([[lobby, street], [hallway]])
    const rain = around.object.getObjectByName("rain on the street") as Mesh
    expect(rain).toBeInstanceOf(Mesh)
    const bounds = new Box3().setFromObject(rain)
    const [floor] = street.floors
    const start = toSpace(floor)
    const end = toSpace({ x: floor.x + floor.width, y: floor.y + floor.height })
    expect(bounds.min.x).toBeCloseTo(start.x)
    expect(bounds.max.z).toBeCloseTo(end.z)
    // Just over the ground, under anyone's feet
    expect(bounds.max.y).toBeGreaterThan(0)
    expect(bounds.max.y).toBeLessThan(0.05)
    // Always drawn, so that its shader is made while loading, and only seen
    // while the street is in view
    const material = rain.material as ShaderMaterial
    around.moveTo([lobby, street])
    expect(rain.visible).toBe(true)
    expect(material.uniforms.uOutside.value).toBe(1)
    around.moveTo([hallway])
    expect(rain.visible).toBe(true)
    expect(material.uniforms.uOutside.value).toBe(0)
    around.follow(daylightAt(12 * 60), 3)
    expect(material.transparent).toBe(true)
    expect(material.depthWrite).toBe(false)
  })
})
