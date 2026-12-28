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
import { PEOPLE, THINGS, toClay } from "./clay"

/*
 * The material of everything solid in the inn. The colour is in the shape,
 * and so is which pattern covers it: see `cover`.
 */

/** Below zero, the sharper of two copies is taken a little more often. */
const SHARPER = "-0.4"

/**
 * Boards run down one pixel for every two to the right. A seam as thin as a
 * pixel would be drawn only on every other one, as dots: the mean of two places
 * a little apart, across that line, makes it whole. The plainest goes without,
 * as reading is slow without a graphics card.
 */
const READ = /* glsl */ `
  #ifdef WINDOW_LIGHT
    vec3 apart = vec3( ( 0.5 * dFdx( vSurface.xy ) + dFdy( vSurface.xy ) ) * 0.35, 0.0 );
    vec4 pattern = 0.5 * (
      texture( uPatterns, vSurface.xyz + apart, ${SHARPER} ) +
      texture( uPatterns, vSurface.xyz - apart, ${SHARPER} )
    );
  #else
    vec4 pattern = texture( uPatterns, vSurface.xyz, ${SHARPER} );
  #endif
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

/** In clay the lines of a pattern are pressed in, and its colours nearly run together. */
const IN_CLAY = {
  pressed: "dot( pattern.rgb, vec3( 0.333 ) )",
  then: /* glsl */ `
    diffuseColor.rgb *= mix( vec3( 1.0 ),
      ( textureLod( uPatterns, vSurface.xyz, 5.0 ).rgb + 0.02 ) / ( pattern.rgb + 0.02 ), 0.5 );
    // Clay is never as smooth as varnish.
    pattern.a *= 0.35;`,
}

/** How much of the light that falls on something glossy is seen in it. */
const SHINE = { lamps: 0.1, windows: 0.18 }

/**
 * Lamps and windows are seen, blurred, in what is glossy. The camera has no
 * perspective, so it looks the same way at everything: along -z, as it sees it.
 */
const GLEAM = /* glsl */ `
  #ifdef WINDOW_LIGHT
    float gloss = pattern.a * vSurface.w;
    if ( gloss > 0.0 ) {
      vec3 shine = vec3( 0.0 );
      #if NUM_POINT_LIGHTS > 0
        for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
          vec3 towards = normalize( pointLights[ i ].position + vViewPosition );
          float met = max( 0.0, dot( normal, normalize( towards + vec3( 0.0, 0.0, 1.0 ) ) ) );
          shine += pointLights[ i ].color * pow( met, 110.0 ) * ${SHINE.lamps.toFixed(3)};
        }
      #endif
      vec3 way = 2.0 * normal.z * normal - vec3( 0.0, 0.0, 1.0 );
      shine += shineOfWindows( inverseTransformDirection( way, viewMatrix ) ) * ${SHINE.windows.toFixed(3)};
      // In brass everything is the colour of brass.
      outgoingLight += shine * gloss * mix( vec3( 1.0 ), diffuseColor.rgb, clamp( gloss - 1.0, 0.0, 1.0 ) );
    }
  #endif
`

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
  /** For the rooms and everything in them. */
  material: Material
  /** Can't be seen, but hides what is behind it. */
  mask: Material
  /** Makes one for a person, as each needs their own: see `bendable.ts`. */
  makeMaterial: () => Material
  /**
   * Makes another like `material`, for what is only in one room. It is freed by who asked
   * for it, as that room may go before the inn does.
   */
  roomMaterial: () => Material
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
      `${GLEAM}\n${soft > 0 ? softLight(soft) : ""}\n$&`,
    )
  }
  // By default it is the code above, which is the same for both.
  material.customProgramCacheKey = () => `surface ${soft}`
  return toClay(material, { ...(soft > 0 ? PEOPLE : THINGS), ...IN_CLAY })
}

export const createMask = (): Material =>
  new MeshBasicMaterial({ colorWrite: false })

/** `stillHere` is called over and over while its patterns are painted: see `createGameView`. */
export const createSurfaces = (stillHere?: () => void): Surfaces => {
  const patterns = createPatterns(stillHere)
  const material = createMaterial(patterns)
  const mask = createMask()
  return {
    ...{ material, mask },
    makeMaterial: () => createMaterial(patterns, ON_PEOPLE),
    roomMaterial: () => createMaterial(patterns),
    dispose() {
      material.dispose()
      mask.dispose()
      patterns.dispose()
    },
  }
}
