import { describe, expect, it } from "vitest"
import type { Mesh, ShaderMaterial, Vector4 } from "three"
import { toSpace } from "@/src/render/space"
import { createSurroundings } from "@/src/render/surroundings"
import { innWorld } from "@/src/sim/rooms"

const { hallway, lobby, "room-1": room1 } = innWorld.rooms

describe("what is around the rooms", () => {
  it("goes around every room in view, as each spills light on it", () => {
    const around = createSurroundings([[hallway, room1, lobby]])
    around.moveTo([hallway, room1, lobby])
    const { uniforms } = (around.object as Mesh).material as ShaderMaterial
    const middles = (uniforms.uFloors.value as Vector4[]).map(({ x, y }) =>
      [x, y].map((value) => value.toFixed(2)).join(),
    )
    for (const floor of [hallway, room1, lobby].flatMap(
      ({ floors }) => floors,
    )) {
      const { x, z } = toSpace({
        x: floor.x + floor.width / 2,
        y: floor.y + floor.height / 2,
      })
      expect(middles).toContain([x, z].map((value) => value.toFixed(2)).join())
    }
  })
})
