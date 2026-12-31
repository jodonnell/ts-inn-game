import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapNearestFilter,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RepeatWrapping,
  type Material,
} from "three"
import { paintPatterns, PATTERNS, SIZE } from "./patterns"
import { replaceIn } from "./shaders"

/*
 * The material of everything solid. The colour is in the shape,
 * and so is which pattern covers it: see `cover`.
 */

/** Below zero, the sharper of two copies is taken a little more often. */
const SHARPER = "-0.4"

const READ = /* glsl */ `
  vec4 pattern = texture( uPatterns, vSurface.xyz, ${SHARPER} );
`

const createPatterns = (stillHere?: () => void) => {
  const { width, height } = SIZE
  const texture = new DataArrayTexture(
    null,
    ...([width, height, PATTERNS.length] as const),
  )
  // They take long to paint, and only the graphics card looks at them: tests go without.
  Object.defineProperty(texture.image, "data", {
    get: () => paintPatterns(stillHere),
  })
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  // Smaller copies, so that nothing flickers when few pixels are drawn. One of
  // them at a time is enough, and much faster without a graphics card: with no
  // perspective, a wall never goes from one over to the next.
  texture.minFilter = LinearMipmapNearestFilter
  texture.generateMipmaps = true
  // Floors look half as deep as they are wide.
  texture.anisotropy = 2
  texture.needsUpdate = true
  return texture
}

/**
 * How much people are lit from where the camera is. Lamps hang on the walls
 * behind them, so their faces would be too dark to see at night.
 */
const ON_PEOPLE = 0.3

/** Soft and warm, and fainter towards the edges, so that they stay round. */
const softLight = (strength: number) => /* glsl */ `
  outgoingLight += diffuseColor.rgb * vec3( 1.0, 0.88, 0.76 ) *
    ${strength.toFixed(2)} * smoothstep( -0.1, 0.9, normal.z );
`

export type Surfaces = Readonly<{
  /** For everything but people. */
  material: Material
  /** Can't be seen, but hides what is behind it. */
  mask: Material
  /** Makes one for a person, as each needs their own: see `bendable.ts`. */
  makeMaterial: () => Material
  dispose: () => void
}>

const createMaterial = (patterns: DataArrayTexture, soft = 0) => {
  const material = new MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPatterns = { value: patterns }
    shader.vertexShader = replaceIn(
      `attribute vec4 surface;\nvarying vec4 vSurface;\n${shader.vertexShader}`,
      "#include <begin_vertex>",
      "$&\nvSurface = surface;",
    )
    const patterned = replaceIn(
      `uniform highp sampler2DArray uPatterns;\nvarying vec4 vSurface;\n${shader.fragmentShader}`,
      "#include <color_fragment>",
      `$&
${READ}
      diffuseColor.rgb *= pattern.rgb;`,
    )
    shader.fragmentShader = replaceIn(
      patterned,
      "#include <opaque_fragment>",
      `${soft > 0 ? softLight(soft) : ""}\n$&`,
    )
  }
  // By default it is the code above, which is the same for both.
  material.customProgramCacheKey = () => `surface ${soft}`
  return material
}

const createMask = (): Material => new MeshBasicMaterial({ colorWrite: false })

/** `stillHere` is called over and over while its patterns are painted: see `createGameView`. */
export const createSurfaces = (stillHere?: () => void): Surfaces => {
  const patterns = createPatterns(stillHere)
  const material = createMaterial(patterns)
  const mask = createMask()
  return {
    ...{ material, mask },
    makeMaterial: () => createMaterial(patterns, ON_PEOPLE),
    dispose() {
      material.dispose()
      mask.dispose()
      patterns.dispose()
    },
  }
}
