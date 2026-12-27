import { Vector3, Vector4 } from "three"

/*
 * The damp fog that comes off the lake at night. It isn't the fog of war, which is what
 * nobody sees: see combat/render/raid/fog.ts. This one is there, and has a light of its own:
 * lamps and neon colour it, warm light thins it, and there is hardly any in a house.
 *
 * It needs no pass of its own. Everything in the town asks for each dot how much fog is on
 * the way from there up to the camera.
 */

type DampLook = Readonly<{
  /** How much of it there is in a tile of air on the ground, */
  thick: number
  /** and by how many tiles up it is down to a third. */
  high: number
  /** From 0 to 1, whether it is the same all over, or in banks with nothing between. */
  patchy: number
  /** The most that it hides of anything, for something to be seen always. */
  most: number
  /** What there is of it right about the player, from 0 to 1, */
  near: number
  /** and how far that goes, in tiles, and from where on there is all of it. */
  about: Readonly<{ clear: number; full: number }>
  /** How much of the shade where things meet is seen through it, from 0 to 1. */
  shade: number
}>

export const DAMP_LOOKS = {
  none: {
    ...{ thick: 0, high: 1, patchy: 0, most: 0, near: 0 },
    ...{ about: { clear: 0, full: 1 }, shade: 1 },
  },
  /** Up to the knees, and all that stands looks out of it. */
  low: {
    ...{ thick: 1.5, high: 0.42, patchy: 0.55, most: 0.9, near: 0.45 },
    ...{ about: { clear: 0.6, full: 4 }, shade: 0.5 },
  },
  /** Drifts through in banks as high as a door, with clear air between. */
  banks: {
    ...{ thick: 0.85, high: 1.3, patchy: 1, most: 0.88, near: 0.2 },
    ...{ about: { clear: 1.5, full: 6 }, shade: 0.4 },
  },
  /** All over and over the roofs: only what is near is clear, and lights far off. */
  thick: {
    ...{ thick: 0.62, high: 2.6, patchy: 0.4, most: 0.94, near: 0.06 },
    ...{ about: { clear: 2.5, full: 9.5 }, shade: 0.2 },
  },
} as const satisfies Readonly<Record<string, DampLook>>
export type Damp = keyof typeof DAMP_LOOKS

const NAMES = Object.keys(DAMP_LOOKS) as Damp[]
export const dampOf = (name: string | null): Damp =>
  NAMES.find((each) => each === name) ?? "none"
export const dampAfter = (damp: Damp): Damp =>
  NAMES[(NAMES.indexOf(damp) + 1) % NAMES.length]

export const createDampUniforms = () => ({
  /** `thick`, `high`, `patchy` and `most`, */
  uDamp: { value: new Vector4(0, 1, 0, 0) },
  /** and `near`, and where that begins and ends. */
  uDampNear: { value: new Vector3(0, 0, 1) },
})
export type DampUniforms = ReturnType<typeof createDampUniforms>

export const setDamp = (
  { uDamp, uDampNear }: DampUniforms,
  { thick, high, patchy, most, near, about }: DampLook,
) => {
  uDamp.value.set(thick, high, patchy, most)
  uDampNear.value.set(near, about.clear, about.full)
}

/** For after `cloudAt` and `lampsAt`. `indoors` is from 0 to 1. */
export const DAMP = /* glsl */ `
  uniform vec4 uDamp;
  uniform vec3 uDampNear;
  uniform vec3 uHero;
  vec3 withDamp( vec3 color, float indoors ) {
    if ( uDamp.x <= 0.0 ) return color;
    float up = max( 0.0, vTown.y );
    vec2 drift = vec2( 0.12, - 0.3 ) * uTime;
    float sum = 0.0;
    vec3 light = vec3( 0.0 );
    // Three layers on the way to the camera, which moves on as far as it goes up
    for ( int i = 0; i < 3; i ++ ) {
      float rise = ( float( i ) + 0.5 ) * uDamp.y * 0.8;
      vec2 at = vTown.xz + rise * 0.593;
      vec2 bank = ( at + drift ) * 0.13;
      float cloud = cloudAt( bank + cloudAt( bank * 1.9 + uTime * 0.02 ) * 0.9 ) * 0.68
        + cloudAt( ( at + drift * 1.7 ) * 0.52 + float( i ) * 3.1 ) * 0.32;
      float lies = mix( 1.0, 1.9 * smoothstep( 0.3, 0.72, cloud ), uDamp.z );
      vec3 lamps = lampsAt( at );
      // What is warm dries the air: a stove, a barrel, a lit window.
      float warm = smoothstep( 0.08, 0.9, lamps.r - lamps.b );
      float part = exp( - ( up + rise ) / uDamp.y ) * lies * ( 1.0 - 0.6 * warm );
      sum += part;
      light += lamps * part;
    }
    light /= max( sum, 0.0001 );
    float far = length( vTown.xz - uHero.xz );
    float about = mix( uDampNear.x, 1.0, smoothstep( uDampNear.y, uDampNear.z, far ) );
    float amount = sum * uDamp.x * uDamp.y * about * ( 1.0 - 0.92 * indoors );
    float share = uDamp.w * ( 1.0 - exp( - amount ) );
    vec3 own = uSky * 0.8 + vec3( 0.085, 0.115, 0.14 );
    return mix( color, own + light * 0.55, share );
  }
`
