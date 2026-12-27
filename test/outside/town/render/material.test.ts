import {
  DataArrayTexture,
  ShaderLib,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three"
import { expect, it } from "vitest"
import { createLampMap } from "@/src/outside/town/render/lampMap"
import { LAYERS } from "@/src/outside/town/render/mason"
import {
  createTownMaterial,
  createTownUniforms,
} from "@/src/outside/town/render/material"

/* What the graphics card is told of all that is built outside. Whether it looks good is seen only there. */

const uniforms = createTownUniforms(
  createLampMap({ width: 4, depth: 4 }, []),
  new DataArrayTexture(),
)
const shaderOf = (material: Material) => {
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(
    shader as unknown as WebGLProgramParametersWithUniforms,
    {} as WebGLRenderer,
  )
  return shader
}

it("has what is glossy show the lamps about it, as water on the ground does", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  expect(fragmentShader).toContain("texture2D( uSeen")
})

it("opens before who is hidden along one torn edge, and leaves no dots there", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  const dotted = fragmentShader.split("\n").filter((line) => /grain/.test(line))
  expect(dotted.length).toBeGreaterThan(0)
  // Only a house whose roof or walls go away as a whole does so in dots.
  for (const line of dotted) expect(line).not.toMatch(/uHero|uShown|open/)
  expect(fragmentShader).toMatch(/if \( open > .*torn.*discard/)
})

it("wears stains away towards their edges, and has none of them glow", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  const [, block] = fragmentShader.split(
    `vKind.x == ${LAYERS.indexOf("worn")}.0`,
  )
  expect(block).toMatch(/^[^}]*discard;[^}]*glow = 0\.0;/)
})

it("has water that stands somewhere mirror the lamps more than paint does", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  const water = /isWater \? vec3\( ([\d.]+) \)/.exec(fragmentShader)
  const paint = /: vec3\( ([\d.]+) \+ [\d.]+ \* slant/.exec(fragmentShader)
  expect(Number(water![1])).toBeGreaterThan(2 * Number(paint![1]))
})
