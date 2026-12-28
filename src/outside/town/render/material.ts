import {
  Color,
  MeshLambertMaterial,
  Vector2,
  Vector3,
  Vector4,
  type DataArrayTexture,
  type DataTexture,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three"
import { GROUND, THINGS, toClay } from "@/src/shared/render/clay"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"
import { HIGHEST, MAPS, type LampMap } from "./lampMap"
import { CHANNELS, LAYERS, MOON, MOST_GLOW, STEM } from "./mason"
import { COVERS } from "./patterns"

/*
 * How the town is lit and covered. Everything in it reads the light of the lamps from one map,
 * and has mist about its feet, also who walks there. So there are only two real lights, the
 * sky and the moon, however many lamps burn.
 */

/** Above this, the near walls of a house and its roof go away. */
export const CUT = 0.95
/** What the ground is in houses has so much more: see ground.ts. */
export const INDOORS = 64
/** So many parts of houses can go away on their own: two for each. */
export const MOST_PARTS = 48
/** So many can be shown behind the inn and its firs at once. */
export const MOST_SHOWN = 6

export const createTownUniforms = (
  map: LampMap,
  patterns: DataArrayTexture,
) => ({
  uLamps: { value: map.lamps },
  uSeen: { value: map.seen },
  uTown: { value: new Vector2(map.size.width, map.size.depth) },
  uCovers: { value: patterns },
  /** How bright neon and dying lamps are now, how strong the wind is, and how much it rains. */
  uFlick: { value: new Vector4(1, 1, 1, 0) },
  uTime: { value: 0 },
  uMist: { value: 1 },
  /** From 0 to 1, whether water lies wide and still on the roads, or in puddles all over. */
  uCalm: { value: 0 },
  /**
   * How bright the light of lamps is by day, all that shines itself, and the moon in chrome: 1
   * at night. What has no power has nothing that shines itself: see townScene.ts.
   */
  uLit: { value: new Vector3(1, 1, 1) },
  /** What of the sky is seen in what is wet or polished, in a puddle, and in mist. */
  uSky: { value: new Color(0x20305e) },
  uGap: { value: new Color(0x20305e) },
  uHaze: { value: new Color(0x20305e) },
  uGone: { value: new Float32Array(MOST_PARTS) },
  /** Where this player is: what is between them and the camera gets thin. */
  uHero: { value: new Vector3(-99, 0, -99) },
  /** Who is behind the inn or a fir, and how far it is thin there: see homeShowing.ts. */
  uShown: {
    value: Array.from({ length: MOST_SHOWN }, () => new Vector4()),
  },
})
export type TownUniforms = ReturnType<typeof createTownUniforms>

const LIGHT = /* glsl */ `
  uniform highp sampler2D uLamps;
  uniform vec2 uTown;
  uniform vec4 uFlick;
  uniform float uTime;
  uniform float uMist;
  uniform vec3 uLit;
  uniform vec3 uSky;
  uniform vec3 uHaze;
  varying vec3 vTown;
  float hashOf( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
  }
  float cloudAt( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix(
      mix( hashOf( i ), hashOf( i + vec2( 1, 0 ) ), f.x ),
      mix( hashOf( i + vec2( 0, 1 ) ), hashOf( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  vec3 lampsAt( vec2 p ) {
    vec2 at = clamp( p / uTown, 0.003, 0.997 );
    float row = at.y / ${MAPS}.0;
    vec3 all = texture2D( uLamps, vec2( at.x, row ) ).rgb
      + texture2D( uLamps, vec2( at.x, row + 1.0 / ${MAPS}.0 ) ).rgb * uFlick.x
      + texture2D( uLamps, vec2( at.x, row + 2.0 / ${MAPS}.0 ) ).rgb * uFlick.y;
    all *= uLit.x;
    // Where many lamps shine it isn't white.
    return all / ( 1.0 + 0.3 * max( all.r, max( all.g, all.b ) ) );
  }
  vec3 withMist( vec3 color, vec3 lamps ) {
    vec2 at = vTown.xz * 0.16 + vec2( uTime * 0.035, uTime * 0.012 );
    float cloud = cloudAt( at ) * 0.6 + cloudAt( at * 2.7 - uTime * 0.03 ) * 0.4;
    float thick = uMist * smoothstep( 0.42, 0.95, cloud ) * exp( - max( 0.0, vTown.y ) * 1.5 );
    return mix( color, uHaze * 0.75 + lamps * 0.34, min( 0.55, thick * 0.6 ) );
  }
`

const VERTEX = /* glsl */ `
  vec4 inTown = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    inTown = instanceMatrix * inTown;
  #endif
  vTown = ( modelMatrix * inTown ).xyz;
`

const give = (
  shader: WebGLProgramParametersWithUniforms,
  uniforms: Partial<TownUniforms>,
) => Object.assign(shader.uniforms, uniforms)

/** Has something from the inn, such as who walks there, be in the light of the town. */
export const lightInTown = <Any extends Material>(
  material: Any,
  uniforms: TownUniforms,
): Any => {
  const { uLamps, uTown, uFlick, uTime, uMist, uLit, uSky, uHaze } = uniforms
  const light = { uLamps, uTown, uFlick, uTime, uMist, uLit, uSky, uHaze }
  changeShader(
    material,
    (before) => `${before} in town`,
    (shader) => {
      give(shader, light)
      shader.vertexShader = replaceIn(
        `varying vec3 vTown;\n${shader.vertexShader}`,
        "#include <project_vertex>",
        `${VERTEX}\n$&`,
      )
      shader.fragmentShader = replaceIn(
        replaceIn(
          `${LIGHT}\n${shader.fragmentShader}`,
          "#include <lights_fragment_end>",
          /* glsl */ `$&
          vec3 facing = inverseTransformDirection( normal, viewMatrix );
          vec3 lamps = lampsAt( vTown.xz + facing.xz * 0.55 );
          reflectedLight.indirectDiffuse += lamps * diffuseColor.rgb * 0.95;`,
        ),
        "#include <opaque_fragment>",
        "outgoingLight = withMist( outgoingLight, lamps );\n$&",
      )
    },
  )
  return material
}

/** What glows more than this is a lamp or a pane. All else has some of their light on it. */
const LAMPS_FROM = 1.2

const COVERED = /* glsl */ `
  uniform mediump sampler2DArray uCovers;
  vec4 coverAt( vec2 at, float layer ) {
    return texture( uCovers, vec3( at / ${COVERS}.0, layer ) ) * ${(255 / 180).toFixed(4)};
  }
`

/** What is worn and glossier than this is water: see stains.ts. */
const WATER = 0.9
/** So far apart one looks for lamps along the way that light takes to what is glossy, in tiles. */
const APART = 0.62
/**
 * Lamps are seen in what is glossy, as in water: one looks along where the light comes from,
 * and finds in the map which lamps are there, and how high. What lies about in their light is
 * seen too, all in one blur. The camera has no perspective, so it is one way for each side.
 *
 * Water that lies somewhere is still and dark. A light is drawn out in it towards who looks, and
 * where there is none, the sky is in it.
 */
const GLEAM = /* glsl */ `
  uniform highp sampler2D uSeen;
  uniform vec3 uGap;
  const vec3 TO_CAMERA = vec3( 0.4545, 0.766, 0.4545 );
  vec3 gleamOf( vec3 facing, vec3 own, float gloss ) {
    vec3 way = reflect( - TO_CAMERA, facing );
    vec3 shine = vec3( 0.0 );
    // Nothing is so smooth that its lamps have hard edges.
    float uneven = cloudAt( vTown.xz * 9.0 + vTown.y * 5.0 ) - 0.5;
    vec3 along = way + 0.05 * uneven;
    along = normalize( along );
    for ( int i = 1; i < 10; i ++ ) {
      vec3 at = vTown + along * ( float( i ) * ${APART} + uneven * 0.2 );
      vec4 lamp = texture2D( uSeen, at.xz / uTown );
      float apart = at.y - lamp.a * ${HIGHEST}.0;
      shine += lamp.rgb * exp( - apart * apart * 3.0 );
    }
    shine = min( shine, vec3( 2.5 ) ) * uLit.x;
    shine += lampsAt( vTown.xz + way.xz * 1.7 ) * 0.3 * ( 1.0 - 0.6 * max( 0.0, way.y ) );
    shine += uSky * uLit.z * 14.0 * pow( max( 0.0, dot( way, vec3( ${MOON.map((each) => (each / Math.hypot(...MOON)).toFixed(4)).join(", ")} ) ) ), 48.0 );
    // Chrome is a mirror in its own colour. Paint and glass are one the more, the flatter one looks.
    float slant = 1.0 - max( 0.0, dot( facing, TO_CAMERA ) );
    vec3 share = gloss > 0.97 ? own * 0.9 : vec3( 0.16 + 0.6 * slant * slant * slant ) * gloss;
    return shine * share;
  }
  vec3 waterAt() {
    vec2 slow = vec2(
      cloudAt( vTown.xz * vec2( 0.9, 2.1 ) + uTime * 0.13 ),
      cloudAt( vTown.xz * vec2( 2.1, 0.9 ) + 31.0 - uTime * 0.13 ) ) - 0.5;
    ivec2 last = textureSize( uSeen, 0 ) - 1;
    vec3 shine = vec3( 0.0 );
    for ( int i = 0; i < 20; i ++ ) {
      float up = 0.3 + float( i ) * 0.3;
      vec2 at = ( vTown.xz - 0.593 * up + slow * ( 0.12 + 0.05 * up ) ) / uTown * vec2( last + 1 ) - 0.5;
      vec2 part = fract( at );
      part *= part * ( 3.0 - 2.0 * part );
      for ( int by = 0; by < 4; by ++ ) {
        ivec2 to = ivec2( by & 1, by >> 1 );
        vec2 corner = vec2( to );
        vec4 lamp = texelFetch( uSeen, clamp( ivec2( floor( at ) ) + to, ivec2( 0 ), last ), 0 );
        vec2 near = mix( 1.0 - part, part, corner );
        float apart = vTown.y + up - lamp.a * ${HIGHEST}.0;
        shine += lamp.rgb * lamp.rgb * near.x * near.y * exp( - apart * apart * 6.0 );
      }
    }
    // A gap in the clouds, that drifts over it
    float gap = cloudAt( vTown.xz * 0.5 + 5.0 + uTime * 0.02 ) * 0.7 + cloudAt( vTown.xz * 1.1 - uTime * 0.03 ) * 0.3;
    vec3 sky = uGap * ( 0.15 + 1.5 * smoothstep( 0.3, 0.8, gap ) );
    shine *= uLit.x;
    // Only what is bright is seen in it, and dark stays between: it is thin water over mud.
    float most = max( shine.r, max( shine.g, shine.b ) );
    return min( shine * 0.26 * most / ( most + 1.6 ), vec3( 0.6 ) ) + sky;
  }
`

/** That of all that is built by a mason: see mason.ts. `sign` is a picture that lies over it. */
export const createTownMaterial = (uniforms: TownUniforms, sign?: Texture) => {
  const material = new MeshLambertMaterial()
  // Its sides that look away from the moon aren't there, so those to it make the shadow.
  material.shadowSide = 0
  material.onBeforeCompile = (shader) => {
    give(shader, uniforms)
    if (sign) shader.uniforms.uSign = { value: sign }
    shader.vertexShader = replaceIn(
      replaceIn(
        /* glsl */ `
        attribute vec4 tint;
        attribute vec4 kind;
        varying vec4 vTint;
        flat varying vec4 vKind;
        flat varying vec3 vStem;
        varying vec3 vFacing;
        varying vec3 vTown;
        uniform float uTime;
        uniform vec4 uFlick;
        ${sign ? "attribute vec2 onSign; varying vec2 vSign;" : ""}
        ${shader.vertexShader}`,
        "#include <begin_vertex>",
        /* glsl */ `$&
        vTint = vec4( pow( tint.rgb, vec3( 2.2 ) ), tint.a * ${MOST_GLOW}.0 );
        vKind = kind;
        vStem = vec3( 0.0 );
        if ( kind.w >= ${STEM.from}.0 ) {
          vec2 far = ( kind.zw - vec2( ${STEM.x}.0, ${STEM.z}.0 ) ) * ${STEM.step};
          vStem = vec3( ( modelMatrix * vec4( position.x - far.x, 0.0, position.z - far.y, 1.0 ) ).xz, 1.0 );
          vKind.zw = vec2( 0.0 );
        }
        vFacing = mat3( modelMatrix ) * normal;
        ${sign ? "vSign = onSign;" : ""}
        if ( vKind.w > ${CHANNELS.cloth - 0.5} ) {
          float far = kind.y / 255.0;
          float gust = sin( uTime * 1.7 + position.x * 0.9 + position.z * 0.7 )
            + 0.5 * sin( uTime * 3.9 + position.x * 2.3 - position.z * 1.9 );
          transformed += vec3( 0.07, 0.035, 0.06 ) * gust * far * uFlick.z;
        }`,
      ),
      "#include <project_vertex>",
      `${VERTEX}\n$&`,
    )
    shader.fragmentShader = replaceIn(
      replaceIn(
        replaceIn(
          /* glsl */ `
          ${LIGHT}
          ${COVERED}
          varying vec4 vTint;
          flat varying vec4 vKind;
          flat varying vec3 vStem;
          varying vec3 vFacing;
          uniform float uGone[ ${MOST_PARTS} ];
          uniform vec3 uHero;
          uniform vec4 uShown[ ${MOST_SHOWN} ];
          ${GLEAM}
          const vec3 UP = vec3( - 0.5417, 0.6428, - 0.5417 );
          // How far a fir is gone where it is so high, as somebody is behind its stem: all around it at
          // once, and from there on up to its tip, or some of it would float over their head. While they
          // come near, it gets shorter from its tip on, and never is a stem without boughs.
          float felledOf( vec4 who, vec2 ahead, float splinter ) {
            vec3 stem = vec3( vStem.x, vTown.y, vStem.y ) - who.xyz;
            stem.y -= splinter;
            // It is before them if it is so far ahead where one sees both at one height.
            float near = who.w * smoothstep( ahead.x, ahead.y, 1.1 * ( stem.x + stem.z ) )
              * smoothstep( 1.2, 0.95, abs( stem.x - stem.z ) * 0.7071 );
            float from = mix( 6.0, - 0.9, near );
            return smoothstep( from - 0.35, from, dot( stem, UP ) );
          }
          // How far something is opened that is so far beside somebody, as one sees it, from the first of
          // these on, and all the way from the second on. A tree opens over a longer stretch, and up to
          // its tip, but its twigs stay, except right before who is there.
          float openOf( vec3 beside, bool isTree, vec2 from ) {
            if ( ! isTree ) return smoothstep( from.x, from.y, length( beside ) );
            vec3 below = beside - 0.62 * max( 0.0, dot( beside, UP ) ) * UP;
            float apart = length( below );
            return max(
              0.4 * smoothstep( 2.5, 1.2, apart ) + ( vStem.z > 0.5 ? 0.12 : 0.38 ) * smoothstep( 1.5, 0.7, apart ),
              smoothstep( 1.0, 0.7, length( beside ) ) );
          }
          ${sign ? "uniform sampler2D uSign; varying vec2 vSign;" : ""}
          ${shader.fragmentShader}`,
          "#include <color_fragment>",
          /* glsl */ `$&
          int part = int( vKind.z + 0.5 );
          float gone = part > 0 ? uGone[ part ] : 0.0;
          // How far it opens before somebody: along an edge that is torn, as if boughs were bent back.
          float open = 0.0;
          vec3 fromHero = vTown - uHero;
          bool isTree = vKind.x == ${LAYERS.indexOf("needles")}.0;
          bool isFir = vStem.z > 0.5;
          // Its trunk ends in splinters, each of them whole from the ground up.
          float splinter = isTree ? 0.0 : 0.55 * cloudAt( vTown.xz * 14.0 );
          float felled = isFir ? felledOf( vec4( uHero, 1.0 ), vec2( 0.5, 0.8 ), splinter ) * smoothstep( 0.9, 1.5, vTown.y ) : 0.0;
          float before = dot( fromHero, TO_CAMERA );
          if ( before > 0.9 && vTown.y > 1.0 )
            open = openOf( fromHero - before * TO_CAMERA, isTree, vec2( 1.4, 0.75 ) );
          if ( vTown.y > 0.1 )
            for ( int i = 0; i < ${MOST_SHOWN}; i ++ ) {
              if ( uShown[ i ].w <= 0.0 ) continue;
              vec3 from = vTown - uShown[ i ].xyz;
              float over = dot( from, TO_CAMERA );
              if ( isFir ) felled = max( felled, felledOf( uShown[ i ], vec2( 0.2, 0.5 ), splinter ) );
              if ( over > 0.3 )
                open = max( open, uShown[ i ].w * openOf( from - over * TO_CAMERA, isTree, vec2( 2.2, 1.3 ) ) );
            }
          // By all else it only gets thin, and its stem stays.
          if ( isFir ) open = max( min( open, 0.97 ), felled );
          if ( isFir && ! isTree ) {
            if ( felled > 0.97 ) discard;
          } else if ( open > 0.0 && ! isTree ) {
            vec2 across = vTown.xz * 7.0 + vTown.y * vec2( 6.0, - 5.0 );
            float torn = cloudAt( across ) * 0.6 + cloudAt( across * 2.7 ) * 0.4;
            if ( open > 0.28 + 0.4 * torn ) discard;
          }
          if ( gone > 0.0 ) {
            float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
            if ( gone > grain ) discard;
          }
          vec3 facing = normalize( vFacing );
          vec3 off = abs( facing );
          float slope = max( 0.35, length( facing.xz ) );
          vec2 at = off.y > 0.93 ? vTown.xz
            : off.x > off.z ? vec2( vTown.z, vTown.y / slope ) : vec2( vTown.x, vTown.y / slope );
          vec4 pattern = coverAt( at, vKind.x );
          float glow = vTint.a;
          // How far it is from where water ends, which is a line, and no edge that crumbles.
          float shore = 0.0;
          bool isWater = vKind.x == ${LAYERS.indexOf("worn")}.0 && vKind.y > ${WATER * 255};
          if ( vKind.x == ${LAYERS.indexOf("needles")}.0 ) {
            // The edges of boughs fray, and nothing of them glows. Before somebody they fray further and
            // further towards the stem, down to twigs, and then to nothing.
            float torn = cloudAt( vTown.xz * 5.0 + vTown.y * vec2( 4.0, - 3.0 ) ) - 0.5;
            float left = 1.0 - open - torn * 0.9 * open * ( 1.0 - open );
            if ( left <= 0.0 || glow / ${MOST_GLOW}.0 > ( 0.62 + pattern.b * 0.55 ) * left ) discard;
            glow = 0.0;
          } else if ( isWater ) {
            shore = 0.36 + 0.4 * cloudAt( vTown.xz * 1.9 + 3.0 ) + 0.16 * cloudAt( vTown.xz * 6.0 ) - glow / ${MOST_GLOW}.0;
            if ( shore < 0.0 ) discard;
            glow = 0.0;
          } else if ( vKind.x == ${LAYERS.indexOf("worn")}.0 ) {
            // Stains wear away towards theirs, first where they lie low.
            if ( glow / ${MOST_GLOW}.0 > 0.03 + pattern.b * 0.95 ) discard;
            glow = 0.0;
          }
          diffuseColor.rgb = vTint.rgb;
          // What is about it is soaked, and darker than when it is dry.
          float under = smoothstep( 0.09, 0.13, shore );
          if ( isWater ) diffuseColor.rgb = mix( vec3( 0.055, 0.042, 0.032 ), vTint.rgb * 0.5, under );
          ${
            sign
              ? `vec4 painted = texture2D( uSign, vSign );
                 if ( painted.a < 0.35 ) discard;
                 diffuseColor.rgb *= painted.rgb;`
              : ""
          }
          diffuseColor.rgb *= pattern.r * mix( vec3( 1.0 ), vec3( 1.1, 0.95, 0.82 ), pattern.g * 0.45 );
          // Without power what shines by itself is only glass.
          if ( uLit.y == 0.0 && glow > ${LAMPS_FROM} )
            diffuseColor.rgb = vec3( 0.05, 0.06, 0.08 ) + 0.12 * diffuseColor.rgb;`,
        ),
        "#include <lights_fragment_end>",
        /* glsl */ `$&
        bool isRoof = part > 0 && facing.y > 0.3 && vTown.y > 2.0;
        // A wall is lit from before it, and less the higher it is.
        vec3 lamps = lampsAt( vTown.xz + facing.xz * 0.5 );
        lamps *= exp( - max( 0.0, vTown.y - 2.3 ) * 0.55 );
        if ( isRoof ) lamps *= 0.0;
        reflectedLight.indirectDiffuse += lamps * diffuseColor.rgb * ( 0.72 + 0.28 * facing.y );`,
      ),
      "#include <opaque_fragment>",
      /* glsl */ `
      if ( glow > 0.0 ) {
        float flick = vKind.w == ${CHANNELS.neon}.0 ? uFlick.x : vKind.w == ${CHANNELS.dying}.0 ? uFlick.y : 1.0;
        outgoingLight += diffuseColor.rgb * glow * flick * uLit.y;
      }
      // What is wet or polished has the sky in it.
      else if ( vKind.w < ${CHANNELS.cloth - 0.5} ) {
        float gloss = vKind.y / 255.0 * pattern.a;
        if ( isWater ) {
          // It stands up a little where it ends, and has a line of light there.
          float line = smoothstep( 0.07, 0.11, shore ) * smoothstep( 0.17, 0.12, shore );
          outgoingLight += waterAt() * ( 0.12 + 0.88 * under ) + ( lamps * 0.05 + uSky * 0.7 ) * line;
        } else {
          if ( gloss > 0.25 ) outgoingLight += gleamOf( facing, diffuseColor.rgb, gloss );
          outgoingLight += uSky * gloss * ( 0.25 + 0.75 * facing.y ) * ( part > 0 && facing.y > 0.3 ? 2.2 : 0.9 );
        }
      }
      outgoingLight = withMist( outgoingLight, lamps );
      vec3 inTheOpen = outgoingLight;
      $&
      // What nobody sees is made darker in between: see fog.ts. Trees keep some of the moon.
      if ( vKind.x == ${LAYERS.indexOf("needles")}.0 )
        gl_FragColor.rgb = max( gl_FragColor.rgb, inTheOpen * vKind.y / 255.0 );`,
    )
  }
  material.customProgramCacheKey = () => `town ${sign ? "sign" : ""}`
  return toClay(material, {
    ...THINGS,
    pressed: "pattern.r",
    // Lamps are looked up by which way it faces.
    then: "facing = normalize( inverseTransformDirection( normal, viewMatrix ) );",
  })
}

/** That of the ground: `areas` says what it is where, five times a tile each way. */
export const createGroundMaterial = (
  uniforms: TownUniforms,
  areas: DataTexture,
  colors: readonly Readonly<{ layer: number; color: number }>[],
) => {
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    give(shader, uniforms)
    shader.uniforms.uAreas = { value: areas }
    shader.uniforms.uColors = {
      value: colors.map(({ color, layer }) => {
        const { r, g, b } = new Color(color)
        return new Vector4(r, g, b, layer)
      }),
    }
    shader.vertexShader = replaceIn(
      `varying vec3 vTown;\n${shader.vertexShader}`,
      "#include <project_vertex>",
      `${VERTEX}\n$&`,
    )
    shader.fragmentShader = replaceIn(
      replaceIn(
        replaceIn(
          /* glsl */ `
          ${LIGHT}
          ${COVERED}
          uniform float uCalm;
          uniform sampler2D uAreas;
          uniform highp sampler2D uSeen;
          uniform vec4 uColors[ ${colors.length} ];
          // Those in a house have ${INDOORS} more.
          int kindAt( vec2 p ) { return int( texture2D( uAreas, p / uTown ).r * 255.0 + 0.5 ); }
          vec4 areaAt( vec2 p ) { return uColors[ kindAt( p ) % ${INDOORS} ]; }
          // Lamps so high above there, going over from each spot of their map to the next
          vec3 lampsOver( vec2 p, float up ) {
            ivec2 last = textureSize( uSeen, 0 ) - 1;
            vec2 at = p / uTown * vec2( last + 1 ) - 0.5;
            vec2 part = fract( at );
            vec3 all = vec3( 0.0 );
            for ( int by = 0; by < 4; by ++ ) {
              ivec2 to = ivec2( by & 1, by >> 1 );
              vec2 corner = vec2( to );
              vec4 lamp = texelFetch( uSeen, clamp( ivec2( floor( at ) ) + to, ivec2( 0 ), last ), 0 );
              vec2 near = mix( 1.0 - part, part, corner );
              float apart = up - lamp.a * ${HIGHEST}.0;
              all += lamp.rgb * near.x * near.y * exp( - apart * apart * 1.1 );
            }
            return all * uLit.x;
          }
          ${shader.fragmentShader}`,
          "#include <color_fragment>",
          /* glsl */ `$&
          vec2 here = vTown.xz;
          float rough = cloudAt( here * 1.7 ) - 0.5;
          float isOut = kindAt( here ) >= ${INDOORS} ? 0.0 : 1.0;
          vec4 area = areaAt( here );
          // Grass and earth have no straight edges.
          vec4 other = areaAt( here + vec2( rough, cloudAt( here * 1.9 + 7.0 ) - 0.5 ) * 0.9 );
          bool isSoft = other.a >= ${LAYERS.indexOf("grass")}.0 && other.a != ${LAYERS.indexOf("tiles")}.0 && other.a != ${LAYERS.indexOf("carpet")}.0;
          if ( isSoft && isOut > 0.5 ) area = other;
          vec4 pattern = coverAt( here, area.a );
          float wide = cloudAt( here * 0.35 + 3.0 ) * 0.6 + cloudAt( here * 0.9 ) * 0.4;
          diffuseColor.rgb = area.rgb * pattern.r * mix( vec3( 1.0 ), vec3( 1.08, 0.96, 0.8 ), pattern.g * 0.5 );
          diffuseColor.rgb *= 0.74 + 0.5 * wide;
          float stands = cloudAt( here * 0.55 + 11.0 ) * 0.62 + cloudAt( here * 1.6 ) * 0.2 + pattern.b * 0.3;
          // On a road they are wide and shallow, with an edge that one hardly sees.
          float calm = cloudAt( here * vec2( 0.16, 0.42 ) + 11.0 ) * 0.7 + cloudAt( here * 0.62 + 4.0 ) * 0.3;
          float water = isOut * ( isSoft ? 0.35 : 1.0 ) * mix(
            smoothstep( 0.69, 0.75, stands + uFlick.w * 0.06 ),
            0.85 * smoothstep( 0.5, 0.78, calm + uFlick.w * 0.05 ), uCalm );
          // The lake is water all over.
          bool isDeep = area.a == ${LAYERS.indexOf("plain")}.0;
          if ( isDeep ) water = 1.0;
          float damp = isOut * pattern.a * 0.5 * ( 0.45 + 0.55 * wide );
          diffuseColor.rgb *= 1.0 - 0.5 * water;`,
        ),
        "#include <lights_fragment_end>",
        /* glsl */ `$&
        vec3 lamps = lampsAt( here );
        reflectedLight.indirectDiffuse += lamps * diffuseColor.rgb;`,
      ),
      "#include <opaque_fragment>",
      /* glsl */ `
      float wet = max( water, damp );
      if ( wet > 0.02 ) {
        // A lamp so high is seen this far before its foot: towards the camera, east and south.
        vec3 mirrored = vec3( 0.0 );
        vec2 ripple = vec2( cloudAt( here * 7.0 + uTime * 0.4 ), cloudAt( here * 7.0 + 31.0 - uTime * 0.4 ) ) - 0.5;
        ripple += ( pattern.r - 0.9 ) * 0.5 * ( 1.0 - water );
        // In what is calm a light is drawn out towards who looks, and not torn apart.
        float along = ( ripple.x + ripple.y ) * 0.5;
        ripple = mix( ripple, vec2( along ) * 0.8 + ripple * 0.12, uCalm );
        for ( int i = 0; i < 7; i ++ ) {
          float up = 0.35 + float( i ) * 0.62;
          mirrored += lampsOver( here - 0.593 * up + ripple * ( 0.1 + up * 0.09 ), up );
        }
        mirrored = mix( mirrored, mirrored * 0.45 + lampsAt( here - 1.25 + ripple ) * 0.4, uCalm );
        outgoingLight += mirrored * wet * ( isDeep ? 1.1 : 0.5 );
        if ( isDeep ) {
          vec2 waves = here * vec2( 1.1, 3.4 ) + vec2( uTime * 0.25, - uTime * 0.12 );
          float crest = cloudAt( waves + ripple ) * 0.6 + cloudAt( waves * 2.3 - uTime * 0.3 ) * 0.4;
          outgoingLight += ( uSky * 1.5 + lamps * 0.25 ) * smoothstep( 0.58, 0.8, crest );
        }
        outgoingLight += uSky * ( water * 0.55 + damp * 0.22 ) * ( 0.75 + 0.6 * cloudAt( here * 0.8 + uTime * 0.05 ) );
        // Drops make rings in it.
        vec2 cell = floor( here * 3.0 );
        float age = fract( uTime * 1.3 + hashOf( cell ) );
        float ring = abs( length( fract( here * 3.0 ) - 0.5 ) - age * 0.45 );
        outgoingLight += uFlick.w * water * ( uSky + lamps * 0.4 ) * 0.7 * ( 1.0 - age ) * smoothstep( 0.05, 0.0, ring );
      }
      outgoingLight = withMist( outgoingLight, lamps );
      $&`,
    )
  }
  material.customProgramCacheKey = () => "town ground"
  return toClay(material, { ...GROUND, pressed: "pattern.r" })
}
