import {
  DataTexture,
  FloatType,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  RedFormat,
  Vector2,
  Vector4,
  type Material,
  type Object3D,
} from "three"
import type { Point } from "@/src/shared/sim/places"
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
 * picture whether somebody sees it: by how far they see in its direction (see rays.ts) and
 * by their cone. So there is no picture of what is seen, no pass more to draw, and nothing
 * that gets coarse. What has been seen before is a little lighter than what hasn't.
 */

const UNITS = 3200
/** Two see for each other. */
const MOST = 2
/** The furthest that anybody sees, in tiles. */
const REACH = Math.ceil(RAID.sight.careful.far / UNITS) + 1

/** How bright and how colourful what isn't seen is, from none to as it would be. */
const UNSEEN = { unknown: 0.38, known: 0.58, color: 0.2 }
/** It is moonlight that is left. */
const TINT = [0.7, 0.82, 1.12]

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
// Where each is, which way they look, and how far around them they see
uniform vec4 uEyes[ ${MOST} ];
// How wide and how far their cone is, and whether there is somebody
uniform vec4 uLooks[ ${MOST} ];
// The house that they are in
uniform vec4 uHouses[ ${MOST} ];

float isOpenAt( int who, float turn, float far ) {
  float at = turn * ${number(RAYS / (2 * Math.PI))} + ${number(RAYS)};
  float first = floor( at );
  float part = at - first;
  float open = 0.0;
  // Over a few directions beside each other, so that edges are soft
  for ( int i = - 1; i <= 2; i ++ ) {
    float sees = texelFetch( uRays, ivec2( ( int( first ) + i ) & ${RAYS - 1}, who ), 0 ).r;
    float share = i == - 1 ? 1.0 - part : i == 2 ? part : 1.0;
    open += share * ( 1.0 - smoothstep( sees - 0.03, sees + 0.12, far ) );
  }
  return open / 3.0;
}

float seenAt( int who ) {
  vec4 eyes = uEyes[ who ];
  vec4 look = uLooks[ who ];
  vec2 to = vRaidAt - eyes.xy;
  float far = length( to );
  if ( look.z == 0.0 || far > ${number(REACH)} ) return 0.0;
  float turn = far > 0.001 ? atan( to.y, to.x ) : 0.0;
  float off = abs( mod( turn - eyes.z + 9.42477796, 6.28318531 ) - 3.14159265 );
  float cone = ( 1.0 - smoothstep( look.x - 0.07, look.x + 0.05, off ) ) *
    ( 1.0 - smoothstep( look.y - 2.2, look.y + 0.3, far ) );
  float around = 1.0 - smoothstep( eyes.w - 0.7, eyes.w + 0.3, far );
  vec4 house = uHouses[ who ];
  vec2 inside = min( vRaidAt - house.xy, house.zw - vRaidAt );
  float room = smoothstep( - 0.02, 0.05, min( inside.x, inside.y ) );
  float seen = max( max( cone, around ), room );
  return seen > 0.0 ? seen * isOpenAt( who, turn, far ) : 0.0;
}
`
const DARKEN = /* glsl */ `
  float raidSeen = max( seenAt( 0 ), seenAt( 1 ) );
  if ( raidSeen < 1.0 ) {
    float raidKnown = texture2D( uKnown, vRaidAt / uAcross ).r;
    vec3 raidDark = mix( vec3( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ) ), outgoingLight, ${number(UNSEEN.color)} );
    raidDark *= vec3( ${TINT.map(number).join(", ")} ) * mix( ${number(UNSEEN.unknown)}, ${number(UNSEEN.known)}, raidKnown );
    outgoingLight = mix( raidDark, outgoingLight, raidSeen );
  }
`

/** For the `userData` of a material that is as bright as ever, though nobody sees it. */
export const STAYS_LIT = { staysLit: true } as const

/** Somebody who sees for the player. */
export type Viewer = Point &
  Readonly<{
    /** As in geometry.ts, but between two steps it needn't be whole. */
    aim: number
    /** Since when they stand still, if they do: see sight.ts. */
    stands: number | null
  }>

export const createFog = (ground: Ground) => {
  const lines = Array.from({ length: MOST }, createRays)
  const far = new Float32Array(RAYS * MOST)
  const texture = new DataTexture(far, RAYS, MOST, RedFormat, FloatType)
  texture.magFilter = texture.minFilter = NearestFilter
  texture.needsUpdate = true
  const known = createKnown(ground)
  const vectors = () => Array.from({ length: MOST }, () => new Vector4())
  const { width, height } = ground.size
  const uniforms = {
    uRays: { value: texture },
    uKnown: { value: known.texture },
    uAcross: { value: new Vector2(width / UNITS, height / UNITS) },
    ...{ uEyes: { value: vectors() }, uLooks: { value: vectors() } },
    uHouses: { value: vectors() },
  }
  let eyes: readonly (Viewer & Readonly<{ look: Look }>)[] = []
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
    look(viewers: readonly Viewer[], now: number, passed: number) {
      eyes = viewers.slice(0, MOST).map((viewer) => ({
        ...{ ...viewer, look: lookOf(viewer.stands, now) },
      }))
      for (let i = 0; i < MOST; i += 1) {
        const one = eyes.at(i)
        uniforms.uLooks.value[i].set(0, 0, 0, 0)
        if (!one) continue
        const { x, y, aim, look } = one
        far.set(lines[i].cast(ground, one, REACH), i * RAYS)
        uniforms.uEyes.value[i].set(
          ...([x / UNITS, y / UNITS, (aim / TURN) * 2 * Math.PI] as const),
          look.near / UNITS,
        )
        uniforms.uLooks.value[i].set(
          ...([
            (look.half / TURN) * 2 * Math.PI,
            look.far / UNITS,
            1,
            0,
          ] as const),
        )
        const house = houseAt(ground, one)
        if (house)
          uniforms.uHouses.value[i].set(
            ...([house.x / UNITS, house.y / UNITS] as const),
            (house.x + house.width) / UNITS,
            (house.y + house.height) / UNITS,
          )
        // A house from nowhere to nowhere
        else uniforms.uHouses.value[i].set(1, 1, 0, 0)
      }
      texture.needsUpdate = true
      known.look(eyes, passed)
    },
    isInSight: (point: Point) =>
      eyes.some((one) => isSeen(ground, one, one.look, point)),
    forget: known.forget,
    dispose() {
      texture.dispose()
      known.texture.dispose()
    },
  }
}
export type Fog = ReturnType<typeof createFog>
