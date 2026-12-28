import { describe, expect, it } from "vitest"
import { MeshLambertMaterial, ShaderLib } from "three"
import { GOOD } from "@/src/render/condition"
import { hangingShapes } from "@/src/render/hangings"
import { createStirring, draughtAt } from "@/src/render/stirring"
import type { Frame } from "@/src/render/frame"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { roomAt, type Hanging } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY } from "../ui/inn"
import { builtInn, find, game, lobby, room1 } from "./shownInn"
import { still } from "./still"

const isCloth = ({ kind }: Hanging) => kind === "curtains" || kind === "valance"
const LOBBY = roomAt(world, world.desk)
/** How far each corner of what hangs there stirs, with its height. */
const stirsOf = (map: string, wanted: (piece: Hanging) => boolean) => {
  const room = world.rooms[map]
  const hanging = room.scenery.hanging.filter(wanted)
  const only = { ...room, scenery: { ...room.scenery, hanging } }
  return hangingShapes(only, only, GOOD.walls).flatMap((shape) => {
    const [places, stir] = [
      shape.getAttribute("position"),
      shape.getAttribute("stir"),
    ]
    return Array.from({ length: places.count }, (_, i) => ({
      y: places.getY(i),
      x: stir.getX(i),
      z: stir.getY(i),
    }))
  })
}
const farOf = ({ x, z }: { x: number; z: number }) => Math.hypot(x, z)

describe("what hangs on walls and stirs", () => {
  it.each(["room-1", "room-3", LOBBY, "manager-room"])(
    "is the curtains of %s, the more the lower, and not at their rod",
    (map) => {
      const stirs = stirsOf(map, isCloth).sort((a, b) => a.y - b.y)
      expect(farOf(stirs[0])).toBeGreaterThan(0.2)
      expect(farOf(stirs.at(-1)!)).toBe(0)
      for (const each of stirs) expect(farOf(each)).toBeLessThanOrEqual(1)
    },
  )

  it("is nothing else", () => {
    for (const map of Object.keys(world.rooms))
      for (const each of stirsOf(map, (piece) => !isCloth(piece)))
        expect(farOf(each)).toBe(0)
  })

  it("goes away from its own wall", () => {
    const south = stirsOf(
      "room-1",
      (piece) => isCloth(piece) && piece.facing === "south",
    )
    const east = stirsOf(
      LOBBY,
      (piece) => isCloth(piece) && piece.facing === "east",
    )
    for (const { x } of south) expect(x).toBeCloseTo(0)
    for (const { z } of east) expect(z).toBeCloseTo(0)
    expect(Math.max(...south.map(({ z }) => z))).toBeGreaterThan(0.2)
    expect(Math.max(...east.map(({ x }) => x))).toBeGreaterThan(0.2)
  })
})

describe("how much of a draught there is", () => {
  const at = (minute: number): Frame =>
    still(
      gameWith(
        { ann: { place: IN_LOBBY } },
        { step: stepsIn(minute - CONFIG.startMinute, CONFIG) },
      ),
    )
  const mostAt = (minute: number) =>
    Math.max(
      ...Array.from({ length: 40 }, (_, i) =>
        draughtAt(at(minute + i), CONFIG),
      ),
    )
  const NOON = 12 * 60
  const DAY = 24 * 60

  it("is a little on a fine day, and more in the storm", () => {
    const [stormy, fine] = [mostAt(NOON), mostAt(DAY + NOON)]
    expect(fine).toBeGreaterThan(0)
    expect(stormy).toBeGreaterThan(1.5 * fine)
  })
})

/** The shader of a material, and what it is given. */
const compiled = (material: MeshLambertMaterial) => {
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = {
    uniforms: {} as Record<string, { value: number }>,
    ...{ vertexShader, fragmentShader },
  }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader
}

describe("the material of what stirs", () => {
  it("moves by the time and the draught, or not at all with reduced motion", () => {
    const stirring = createStirring(CONFIG)
    const material = new MeshLambertMaterial()
    stirring.stir(material)
    const one = compiled(material)
    expect(one.vertexShader).toContain("attribute vec2 stir;")
    const frame = at0()
    stirring.follow(frame, false)
    expect(one.uniforms.uSeconds.value).toBeGreaterThan(0)
    expect(one.uniforms.uDraught.value).toBeGreaterThan(0)
    stirring.follow(frame, true)
    expect(one.uniforms.uDraught.value).toBe(0)
  })
  const at0 = () =>
    still(gameWith({ ann: { place: IN_LOBBY } }, { step: 2000 }))
})

describe("what hangs on the walls of the inn", () => {
  it("has a material that stirs, with one shader for all rooms, and walls don't", () => {
    const { scene, show } = builtInn()
    const keyIn = (place: typeof lobby, name: string) => {
      show(still(game({ ann: place })), "ann")
      let key: string | undefined
      scene.traverseVisible((object) => {
        if (object.name === name && "material" in object)
          key ??= (
            object.material as MeshLambertMaterial
          ).customProgramCacheKey()
      })
      return key
    }
    expect(find(scene, "hangings")).toBeDefined()
    const key = keyIn(lobby, "hangings")
    expect(key).toContain("stir")
    expect(keyIn(room1, "hangings")).toBe(key)
    expect(keyIn(lobby, "walls")).not.toContain("stir")
  })
})
