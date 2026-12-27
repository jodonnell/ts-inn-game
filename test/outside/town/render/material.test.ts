import {
  DataArrayTexture,
  DataTexture,
  MeshLambertMaterial,
  ShaderLib,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three"
import { expect, it } from "vitest"
import { createLampMap } from "@/src/outside/town/render/lampMap"
import { LAYERS } from "@/src/outside/town/render/mason"
import {
  createGroundMaterial,
  createTownMaterial,
  createTownUniforms,
  lightInTown,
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

it("mirrors lamps smoothly in water: between the spots of their map, and with no noise of its own", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  const [, after] = fragmentShader.split("vec3 waterAt(")
  const water = after.slice(0, after.indexOf("\n  }\n"))
  expect(water.match(/texelFetch\( uSeen/g)).toHaveLength(1)
  expect(water).toMatch(/for \( int \w+ = 0; \w+ < 4;/)
  expect(water).toContain("mix( 1.0 - part, part, corner )")
  // Its sky, for what is far from any lamp
  expect(water).toContain("uGap")
})

it("mirrors lamps smoothly on damp ground too, with no edges of the spots of their map", () => {
  const { fragmentShader } = shaderOf(
    createGroundMaterial(uniforms, new DataTexture(), []),
  )
  // Never one spot alone: the map can't go over from one to the next by itself, as heights have no mean.
  expect(fragmentShader).not.toContain("texture2D( uSeen")
  expect(fragmentShader.match(/texelFetch\( uSeen/g)).toHaveLength(1)
  expect(fragmentShader).toContain("mix( 1.0 - part, part, corner )")
})

it("opens a tree by thinning its boughs to twigs, with none of it cut along a line", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  // The torn edge is for all else.
  expect(fragmentShader).toMatch(/if \( open > 0\.0 && ! isTree \)/)
  // How far boughs fray is by how far they are opened, and all of them go in the end.
  const [, boughs] = fragmentShader.split(
    `vKind.x == ${LAYERS.indexOf("needles")}.0 ) {`,
  )
  expect(boughs).toMatch(
    /^[^}]*left = [^;]*open[^}]*left <= 0\.0 \|\|[^}]*\* left \) discard;/,
  )
})

it("has a fir go as a whole from where somebody is behind its stem up to its tip, and leaves nothing afloat", () => {
  const { vertexShader, fragmentShader } = shaderOf(
    createTownMaterial(uniforms),
  )
  expect(vertexShader).toContain("vStem = ")
  const [, after] = fragmentShader.split("float felledOf(")
  const felled = after.slice(0, after.indexOf("\n          }\n"))
  // By its stem and by how high it is, and by nothing else: the same all around the stem
  expect(felled).toContain("vec3( vStem.x, vTown.y, vStem.y )")
  expect(felled.replace("vTown.y", "")).not.toContain("vTown")
  // From some height on up all of it goes. The nearer the stem is to them, the lower that is.
  expect(felled).toMatch(/float from = mix\( [\d.]+, - [\d.]+, near \)/)
  expect(felled).toMatch(
    /return smoothstep\( from[^,]*, from, dot\( stem, UP \) \)/,
  )
  // By all else a fir gets thin, and keeps its stem.
  expect(fragmentShader).toMatch(
    /if \( isFir \) open = max\( min\( open, 0\.\d+ \), felled \)/,
  )
  // Its trunk ends in splinters, each up from the ground: never lower than its stem goes.
  expect(fragmentShader).toMatch(
    /splinter = isTree \? 0\.0 : [\d.]+ \* cloudAt\( vTown\.xz/,
  )
  expect(felled).toContain("stem.y -= splinter")
})

it("has every light that is read from the map of lamps be as weak as they all are by day", () => {
  for (const material of [
    createTownMaterial(uniforms),
    createGroundMaterial(uniforms, new DataTexture(), []),
    lightInTown(new MeshLambertMaterial(), uniforms),
  ]) {
    const { uniforms: given, fragmentShader } = shaderOf(material)
    expect(given).toHaveProperty("uLit")
    const reads = fragmentShader
      .split(/\n(?= *(?:vec3|vec4|float|int|bool|void) \w+\( )/)
      .filter((part) => /(texture2D|texelFetch)\( u(Seen|Lamps)/.test(part))
    expect(reads.length).toBeGreaterThan(0)
    for (const each of reads) expect(each).toContain("uLit.x")
  }
})

it("has the one bright spot of the sky in chrome be as strong as that is to be", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  const spots = fragmentShader
    .split("\n")
    .filter((line) => /uSky.*pow\(/.test(line))
  expect(spots).toHaveLength(1)
  expect(spots[0]).toContain("uLit.z")
})

it("has neon pale by day too, by a share of its own", () => {
  const { fragmentShader } = shaderOf(createTownMaterial(uniforms))
  expect(fragmentShader).toMatch(/glow \* flick \* uLit\.y/)
})
