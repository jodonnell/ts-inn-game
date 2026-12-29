import {
  DataTexture,
  FloatType,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  RedFormat,
  Vector2,
  Vector3,
  Vector4,
  type Material,
  type Object3D,
} from "three"
import type { Point, Rect } from "@/src/shared/sim/places"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  isSeen,
  lookOf,
  type Ground,
  type Look,
} from "@/src/outside/combat/sim/raid/sight"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"
import { createKnown } from "./known"
import { createRays, RAYS } from "./rays"

/*
 * What isn't in sight is darker and greyer. All that is solid asks for each dot of the
 * picture whether the player sees it: by how far they see in its direction (see rays.ts) and
 * by their cone. A friend sees only for themselves. So there is no picture of what is seen, no pass more to draw, and nothing
 * that gets coarse. What has been seen before is a little lighter than what hasn't.
 */

const UNITS = 3200
/** The furthest that anybody sees, in tiles. */
const REACH = Math.ceil(RAID.sight.careful.far / UNITS) + 1

/**
 * How bright what isn't seen is, before one has been there and after, and how colourful, all
 * from none to as it would be, and what is left of red, green and blue.
 */
const UNSEEN = {
  // It is moonlight that is left.
  night: { is: [0.38, 0.58, 0.2], tint: [0.7, 0.82, 1.12] },
  // The same haze as everywhere
  day: { is: [0.5, 0.6, 0.5], tint: [0.92, 0.96, 1] },
} as const

/** How bright it is where nobody can go at all, and over how many tiles it gets so dark. */
const BEYOND = { is: 0.05, over: 2.2 }
/**
 * A flashlight, by night: how bright, how far from its middle it is as bright, and up to where it
 * shines at all, in radians, after how many tiles it is half as bright, and its colour.
 */
const TORCH = {
  ...{ bright: 0.85, full: 0.26, ends: 0.52, half: 8 },
  color: [1, 0.88, 0.66],
} as const
/** Everywhere */
const ALL = [-1e4, -1e4, 1e4, 1e4] as const

const VERTEX = /* glsl */ `
  vec4 raidAt = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    raidAt = instanceMatrix * raidAt;
  #endif
  vRaidAt = ( modelMatrix * raidAt ).xz;
`
const number = (value: number) => value.toFixed(4)
const FRAGMENT = /* glsl */ `
varying vec2 vRaidAt;
uniform highp sampler2D uRays;
uniform sampler2D uKnown;
uniform vec2 uAcross;
// Where the player is, which way they look, and how far around them they see
uniform vec4 uEyes;
// How wide and how far their cone is
uniform vec2 uLook;
// The house that they are in
uniform vec4 uHouse;
// What isn't seen: see UNSEEN
uniform vec3 uUnseen;
uniform vec3 uTint;
// From where to where one can go: see BEYOND
uniform vec4 uWithin;
// How bright one's flashlight is
uniform float uTorch;

float isOpenAt( float turn, float far ) {
  float at = turn * ${number(RAYS / (2 * Math.PI))} + ${number(RAYS)};
  float first = floor( at );
  float part = at - first;
  float open = 0.0;
  // Over a few directions beside each other, so that edges are soft
  for ( int i = - 1; i <= 2; i ++ ) {
    float sees = texelFetch( uRays, ivec2( ( int( first ) + i ) & ${RAYS - 1}, 0 ), 0 ).r;
    float share = i == - 1 ? 1.0 - part : i == 2 ? part : 1.0;
    open += share * ( 1.0 - smoothstep( sees - 0.03, sees + 0.12, far ) );
  }
  return open / 3.0;
}

float seenAt() {
  vec2 to = vRaidAt - uEyes.xy;
  float far = length( to );
  if ( far > ${number(REACH)} ) return 0.0;
  float turn = far > 0.001 ? atan( to.y, to.x ) : 0.0;
  float off = abs( mod( turn - uEyes.z + 9.42477796, 6.28318531 ) - 3.14159265 );
  float cone = ( 1.0 - smoothstep( uLook.x - 0.07, uLook.x + 0.05, off ) ) *
    ( 1.0 - smoothstep( uLook.y - 2.2, uLook.y + 0.3, far ) );
  float around = 1.0 - smoothstep( uEyes.w - 0.7, uEyes.w + 0.3, far );
  vec2 inside = min( vRaidAt - uHouse.xy, uHouse.zw - vRaidAt );
  float room = smoothstep( - 0.02, 0.05, min( inside.x, inside.y ) );
  float seen = max( max( cone, around ), room );
  return seen > 0.0 ? seen * isOpenAt( turn, far ) : 0.0;
}
`
const DARKEN = /* glsl */ `
  float raidSeen = seenAt();
  if ( raidSeen < 1.0 ) {
    float raidKnown = texture2D( uKnown, vRaidAt / uAcross ).r;
    vec3 raidDark = mix( vec3( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ) ), outgoingLight, uUnseen.z );
    raidDark *= uTint * mix( uUnseen.x, uUnseen.y, raidKnown );
    outgoingLight = mix( raidDark, outgoingLight, raidSeen );
  }
  if ( uTorch > 0.0 && raidSeen > 0.0 ) {
    vec2 raidTo = vRaidAt - uEyes.xy;
    float raidFar = length( raidTo );
    float raidTurn = raidFar > 0.001 ? atan( raidTo.y, raidTo.x ) : 0.0;
    float raidSide = abs( mod( raidTurn - uEyes.z + 9.42477796, 6.28318531 ) - 3.14159265 );
    float raidBeam = 1.0 - smoothstep( ${number(TORCH.full)}, ${number(TORCH.ends)}, raidSide );
    // It is held before one, and leaves a little light all around.
    raidBeam = raidBeam * smoothstep( 0.2, 1.4, raidFar ) + 0.34 * ( 1.0 - smoothstep( 1.0, 5.5, raidFar ) );
    float raidFades = raidFar / ${number(TORCH.half)};
    outgoingLight += diffuseColor.rgb * vec3( ${TORCH.color.map(number).join(", ")} ) *
      uTorch * raidSeen * raidBeam / ( 1.0 + raidFades * raidFades );
  }
  vec2 raidOff = max( max( uWithin.xy - vRaidAt, vRaidAt - uWithin.zw ), 0.0 );
  outgoingLight *= mix( 1.0, ${number(BEYOND.is)}, smoothstep( 0.0, ${number(BEYOND.over)}, length( raidOff ) ) );
`

/** For the `userData` of a material that is as bright as ever, though nobody sees it. */
export const STAYS_LIT = { staysLit: true } as const

/** Whoever looks at the picture, out there. */
export type Viewer = Point &
  Readonly<{
    /** As in geometry.ts, but between two steps it needn't be whole. */
    aim: number
    /** Since when they stand still, if they do: see sight.ts. */
    stands: number | null
  }>

export const createFog = (first: Ground) => {
  let ground = first
  const lines = createRays()
  const far = new Float32Array(RAYS)
  const texture = new DataTexture(far, RAYS, 1, RedFormat, FloatType)
  texture.magFilter = texture.minFilter = NearestFilter
  texture.needsUpdate = true
  const known = createKnown(ground)
  const { width, height } = ground.size
  const uniforms = {
    uRays: { value: texture },
    uKnown: { value: known.texture },
    uAcross: { value: new Vector2(width / UNITS, height / UNITS) },
    ...{ uEyes: { value: new Vector4() }, uLook: { value: new Vector2() } },
    uHouse: { value: new Vector4() },
    uUnseen: { value: new Vector3(...UNSEEN.night.is) },
    uTint: { value: new Vector3(...UNSEEN.night.tint) },
    uWithin: { value: new Vector4(...ALL) },
    uTorch: { value: 0 },
  }
  const byDay = {
    is: new Vector3(...UNSEEN.day.is),
    tint: new Vector3(...UNSEEN.day.tint),
  }
  let eyes: (Viewer & Readonly<{ look: Look }>) | null = null
  const covered = new WeakSet<Material>()

  /** Has this one darkened too. Only before it is drawn for the first time. */
  const coverMaterial = (material: Material) => {
    if (covered.has(material)) return
    covered.add(material)
    changeShader(
      material,
      (before) => `${before} in fog`,
      (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = replaceIn(
          `varying vec2 vRaidAt;\n${shader.vertexShader}`,
          ...(["#include <project_vertex>", `$&\n${VERTEX}`] as const),
        )
        shader.fragmentShader = replaceIn(
          `${FRAGMENT}\n${shader.fragmentShader}`,
          ...(["#include <opaque_fragment>", `${DARKEN}\n$&`] as const),
        )
      },
    )
  }

  return {
    /** The same place, but other things stand there. */
    goOnIn: (next: Ground) => void (ground = next),
    coverMaterial,
    /** All that is solid in a scene. What shines by itself does so in the dark too. */
    cover(scene: Object3D) {
      scene.traverse((each) => {
        if (!(each instanceof Mesh)) return
        const { material } = each as Mesh
        for (const one of [material].flat())
          if (one instanceof MeshLambertMaterial && !one.userData.staysLit)
            coverMaterial(one)
      })
    },
    /** From where it is seen from now on, at this moment in steps. */
    look(viewer: Viewer, now: number, passed: number) {
      const look = lookOf(viewer.stands, now)
      eyes = { ...viewer, look }
      const { x, y, aim } = viewer
      far.set(lines.cast(ground, viewer, REACH))
      uniforms.uEyes.value.set(
        ...([x / UNITS, y / UNITS, (aim / TURN) * 2 * Math.PI] as const),
        look.near / UNITS,
      )
      uniforms.uLook.value.set(
        (look.half / TURN) * 2 * Math.PI,
        look.far / UNITS,
      )
      const house = houseAt(ground, viewer)
      if (house)
        uniforms.uHouse.value.set(
          ...([house.x / UNITS, house.y / UNITS] as const),
          (house.x + house.width) / UNITS,
          (house.y + house.height) / UNITS,
        )
      // A house from nowhere to nowhere
      else uniforms.uHouse.value.set(1, 1, 0, 0)
      texture.needsUpdate = true
      known.look(ground, eyes, passed)
    },
    /** From 0 at night to 1 by day. How far one sees is the same. */
    lighten(day: number) {
      uniforms.uUnseen.value.set(...UNSEEN.night.is).lerp(byDay.is, day)
      uniforms.uTint.value.set(...UNSEEN.night.tint).lerp(byDay.tint, day)
    },
    /** How much of one's flashlight is to be seen, from 0 to 1: nothing by day, or if one has none. */
    shine(share: number) {
      uniforms.uTorch.value = TORCH.bright * share
    },
    /** Has it be all but black beyond this, where nobody can go, or nowhere. */
    keepWithin(area: Rect | null) {
      if (!area) return void uniforms.uWithin.value.set(...ALL)
      const { x, y, width, height } = area
      uniforms.uWithin.value.set(
        ...([x / UNITS, y / UNITS] as const),
        ...([(x + width) / UNITS, (y + height) / UNITS] as const),
      )
    },
    /** Has all be as bright as if it were seen, until it is lightened again. */
    showAll() {
      uniforms.uUnseen.value.set(1, 1, 1)
      uniforms.uTint.value.set(1, 1, 1)
    },
    isInSight: (point: Point) =>
      eyes !== null && isSeen(ground, eyes, eyes.look, point),
    forget: known.forget,
    dispose() {
      texture.dispose()
      known.texture.dispose()
    },
  }
}
export type Fog = ReturnType<typeof createFog>
