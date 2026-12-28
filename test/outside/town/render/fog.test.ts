import {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  ShaderLib,
  type Vector4,
  type DataArrayTexture,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three"
import { describe, expect, it } from "vitest"
import { createFog, STAYS_LIT } from "@/src/outside/combat/render/raid/fog"
import type { LampMap } from "@/src/outside/town/render/lampMap"
import {
  createTownUniforms,
  lightInTown,
} from "@/src/outside/town/render/material"
import { NEVER_STILL, type Ground } from "@/src/outside/combat/sim/raid/sight"

const TILE = 3200
const GROUND: Ground = {
  size: { width: 40 * TILE, height: 30 * TILE },
  things: [],
}

const compiled = (material: Material, of: "lambert" | "basic") => {
  const { vertexShader, fragmentShader } = ShaderLib[of]
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(
    shader as unknown as WebGLProgramParametersWithUniforms,
    null as unknown as WebGLRenderer,
  )
  return shader as typeof shader & { uniforms: Record<string, unknown> }
}

describe("what isn't in sight", () => {
  it("is darkened in all that a scene is made of, once each", () => {
    const fog = createFog(GROUND)
    const shared = new MeshLambertMaterial()
    const scene = new Group()
    scene.add(new Mesh(undefined, shared), new Mesh(undefined, shared))
    fog.cover(scene)
    const { uniforms, vertexShader, fragmentShader } = compiled(
      shared,
      "lambert",
    )
    expect(uniforms).toHaveProperty("uRays")
    expect(vertexShader.split("varying vec2 vRaidAt").length).toBe(2)
    expect(fragmentShader).toContain("seenAt")
  })

  it("leaves out what is as bright as ever: home", () => {
    const fog = createFog(GROUND)
    const home = new MeshLambertMaterial()
    home.userData = { ...STAYS_LIT }
    const scene = new Group()
    scene.add(new Mesh(undefined, home))
    fog.cover(scene)
    expect(compiled(home, "lambert").uniforms).not.toHaveProperty("uRays")
  })

  it("says nothing twice in a town, which lights its things in its own way", () => {
    const fog = createFog(GROUND)
    const ofTown = createTownUniforms(
      { size: { width: 1, depth: 1 } } as LampMap,
      null as unknown as DataArrayTexture,
    )
    const lit = lightInTown(new MeshLambertMaterial(), ofTown)
    fog.coverMaterial(lit)
    const { vertexShader, fragmentShader } = compiled(lit, "lambert")
    for (const text of [vertexShader, fragmentShader]) {
      const names = [
        ...text.matchAll(/^\s*(?:uniform|varying) .*?(\w+)[ ;[]*[^;]*;/gm),
      ]
        .map(([line]) => /(\w+)(?:\[[^\]]*\])?\s*;/.exec(line)![1])
        .filter((name) => /^[uv][A-Z]/.test(name))
      expect(names).toContain("vRaidAt")
      expect(names.toSorted()).toEqual([...new Set(names)].toSorted())
    }
  })

  it("is left out where a material is to shine through", () => {
    const fog = createFog(GROUND)
    const lamp = new MeshBasicMaterial()
    const scene = new Group()
    scene.add(new Mesh(undefined, lamp))
    fog.cover(scene)
    expect(compiled(lamp, "basic").uniforms).not.toHaveProperty("uRays")
  })

  it("goes by where the player looks, and by nobody else", () => {
    const fog = createFog(GROUND)
    const at = (x: number) => ({ x: x * TILE, y: 15 * TILE })
    const ann = { ...at(20), aim: 0, stands: NEVER_STILL }
    fog.look(ann, 0, 0.016)
    expect(fog.isInSight(at(25))).toBe(true)
    expect(fog.isInSight(at(12))).toBe(false)
    fog.look({ ...ann, aim: 2048 }, 0, 0.016)
    expect(fog.isInSight(at(25))).toBe(false)
    expect(fog.isInSight(at(12))).toBe(true)
  })

  it("is next to nothing beyond where one can go, if there is such an edge", () => {
    const fog = createFog(GROUND)
    const solid = new MeshLambertMaterial()
    fog.coverMaterial(solid)
    const { uniforms, fragmentShader } = compiled(solid, "lambert")
    expect(fragmentShader).toContain("uWithin")
    const edges = () => {
      const { x, y, z, w } = (uniforms.uWithin as { value: Vector4 }).value
      return [x, y, z, w]
    }
    const everywhere = edges()
    expect(everywhere[0]).toBeLessThan(0)
    expect(everywhere[2]).toBeGreaterThan(GROUND.size.width / TILE)
    fog.keepWithin({
      ...{ x: 5 * TILE, y: 6 * TILE, width: 8 * TILE, height: 4 * TILE },
    })
    expect(edges()).toEqual([5, 6, 13, 10])
    fog.keepWithin(null)
    expect(edges()).toEqual(everywhere)
  })

  describe("by day", () => {
    const fog = createFog(GROUND)
    const solid = new MeshLambertMaterial()
    fog.coverMaterial(solid)
    const { uniforms } = compiled(solid, "lambert")
    type Dark = Readonly<{ x: number; y: number; z: number }>
    /** How much is left of white where one has been, and where one hasn't. */
    const leftAt = (day: number) => {
      fog.lighten(day)
      const value = (name: string) => (uniforms[name] as { value: Dark }).value
      const [{ x, y }, { x: r, y: g, z: b }] = [
        value("uUnseen"),
        value("uTint"),
      ]
      return {
        known: [r * y, g * y, b * y],
        unknown: [r * x, g * x, b * x],
      }
    }

    it("is a little less dark than at night where nobody has been, but clearly darker still than what is in sight", () => {
      const [night, day] = [leftAt(0), leftAt(1)]
      for (const which of ["known", "unknown"] as const)
        day[which].forEach((share) => expect(share).toBeLessThan(0.7))
      expect(day.unknown[0]).toBeGreaterThan(night.unknown[0])
      expect(day.known[0]).toBeGreaterThan(day.unknown[0])
    })

    it("has lost the blue of the moon, which is as ever at night", () => {
      const [r, , b] = leftAt(1).known
      expect(b / r).toBeLessThan(1.25)
      const night = leftAt(0)
      expect(night.unknown).toEqual([0.7 * 0.38, 0.82 * 0.38, 1.12 * 0.38])
      expect(night.known).toEqual([0.7 * 0.58, 0.82 * 0.58, 1.12 * 0.58])
    })
  })
})
