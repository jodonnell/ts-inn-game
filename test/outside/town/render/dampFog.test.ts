import { MeshLambertMaterial, ShaderLib } from "three"
import type {
  DataArrayTexture,
  Material,
  WebGLProgramParametersWithUniforms,
  WebGLRenderer,
} from "three"
import { expect, it } from "vitest"
import {
  DAMP_LOOKS,
  dampAfter,
  dampOf,
  type Damp,
} from "@/src/outside/town/render/dampFog"
import type { LampMap } from "@/src/outside/town/render/lampMap"
import {
  createTownMaterial,
  createTownUniforms,
  lightInTown,
} from "@/src/outside/town/render/material"

const uniformsOfTown = () =>
  createTownUniforms(
    { size: { width: 1, depth: 1 } } as LampMap,
    null as unknown as DataArrayTexture,
  )

it("is there only if it is asked for by a name that there is", () => {
  expect(dampOf(null)).toBe("none")
  expect(dampOf("soup")).toBe("none")
  expect(dampOf("banks")).toBe("banks")
})

it("goes through all its looks and none, and then begins again", () => {
  const seen: Damp[] = ["none"]
  for (let next = dampAfter("none"); next !== "none"; next = dampAfter(next))
    seen.push(next)
  expect(seen.toSorted()).toEqual(Object.keys(DAMP_LOOKS).toSorted())
})

it("never hides all of anything, and is thinner about the player", () => {
  for (const { most, near, about } of Object.values(DAMP_LOOKS)) {
    expect(most).toBeLessThan(1)
    expect(near).toBeLessThan(1)
    expect(about.clear).toBeLessThan(about.full)
  }
})

it("lies about all in the town, also who walks there", () => {
  const uniforms = uniformsOfTown()
  const { fragmentShader, vertexShader } = ShaderLib.lambert
  const materials: Material[] = [
    createTownMaterial(uniforms),
    lightInTown(new MeshLambertMaterial(), uniforms),
  ]
  for (const material of materials) {
    const shader = { uniforms: {}, fragmentShader, vertexShader }
    material.onBeforeCompile(
      shader as unknown as WebGLProgramParametersWithUniforms,
      null as unknown as WebGLRenderer,
    )
    expect(shader.uniforms).toMatchObject({ uDamp: uniforms.uDamp })
    expect(shader.fragmentShader).toContain("withDamp(")
  }
})
