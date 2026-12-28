import type { Material } from "three"
import { changeShader, replaceIn } from "./shaders"

/*
 * A trial: everything as if it were pressed out of clay and filmed one picture at a time.
 * `?clay` in the address asks for it, and without that nothing here does anything.
 *
 * The marks of thumbs, the wax and the boil are adapted from claykit.js of claymation,
 * https://github.com/fournarin/claymation
 *
 * MIT License. Copyright (c) 2026 Narinthon Yangngam
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this
 * software and associated documentation files (the "Software"), to deal in the Software
 * without restriction, including without limitation the rights to use, copy, modify, merge,
 * publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons
 * to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
 * INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
 * PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE
 * FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
 * DEALINGS IN THE SOFTWARE.
 */

/** So many poses a second, each held until the next. */
const POSES = 12

let isOn = false
/** What is made from now on is of clay, or isn't. */
export const setClay = (on: boolean) => {
  isOn = on
}
export const inClay = () => isOn

/** Which pose it is at this time, in ms. */
export const clayTick = (ms: number) => Math.floor((ms * POSES) / 1000 + 1e-6)

/** What it is of, as they are made in different ways. */
export type Clay = Readonly<{
  /** Marks for each tile: more for what is small. */
  marks: number
  /** How deep they are. */
  deep: number
  /** How far it moves from pose to pose, in tiles. */
  boil: number
  /** GLSL for how light its pattern is, whose lines are then pressed in. */
  pressed?: string
  /** GLSL for after its marks are known. */
  then?: string
}>

/** Walls, floors and all that stands about */
export const THINGS: Clay = { marks: 1.7, deep: 1.1, boil: 0 }
/** What one walks on outside: broad and shallow, or it looks like the moon */
export const GROUND: Clay = { marks: 1, deep: 0.75, boil: 0 }
/** People, who are touched anew for each pose */
export const PEOPLE: Clay = { marks: 3.6, deep: 1.25, boil: 0.006 }

const pose = { value: 0 }
/** Has everything be touched again if it is time for that. */
export const boilAt = (ms: number) => {
  pose.value = clayTick(ms) % 997
}

const NOISE = /* glsl */ `
  float clayHash( vec3 p ) {
    p = fract( p * 0.3183099 + vec3( 0.71, 0.113, 0.419 ) ) * 17.0;
    return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
  }
  float clayNoise( vec3 x ) {
    vec3 i = floor( x );
    vec3 f = fract( x );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix(
      mix( mix( clayHash( i ), clayHash( i + vec3( 1, 0, 0 ) ), f.x ),
        mix( clayHash( i + vec3( 0, 1, 0 ) ), clayHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
      mix( mix( clayHash( i + vec3( 0, 0, 1 ) ), clayHash( i + vec3( 1, 0, 1 ) ), f.x ),
        mix( clayHash( i + vec3( 0, 1, 1 ) ), clayHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
      f.z ) * 2.0 - 1.0;
  }
  // By where it is and not by where it faces, so that corners stay shut
  vec3 clayDrift( vec3 p ) {
    return vec3( clayNoise( p ), clayNoise( p + 19.7 ), clayNoise( p + 43.1 ) );
  }
`

/**
 * Each press of a thumb leaves a shallow cup, the cups meet in soft ridges, and skin that is
 * dragged over it leaves fine lines. A few keep part of a print.
 */
const MARKS = /* glsl */ `
  varying vec3 vClay;
  float clayDabs( vec3 p, float pixel, out vec3 slope, out float fine ) {
    vec3 c = floor( p - 0.5 );
    float sum = 0.0, best = 9.0, next = 9.0;
    vec3 id = vec3( 0.0 ), q = vec3( 0.0 );
    slope = vec3( 0.0 );
    fine = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      vec3 g = c + vec3( i & 1, ( i >> 1 ) & 1, i >> 2 );
      vec3 o = vec3( clayHash( g + 3.1 ), clayHash( g + 31.7 ), clayHash( g + 57.3 ) ) * 0.6 + 0.2;
      vec3 d = p - g - o;
      float l = dot( d, d );
      float w = max( 0.0, 1.0 - l / 0.49 );
      float k = w * w * ( 0.25 + 1.5 * clayHash( g + 77.1 ) );
      sum += w * k;
      slope -= d * k;
      if ( l < best ) { next = best; best = l; id = g; q = d; } else next = min( next, l );
    }
    slope *= - 1.5 * 6.0 / 0.49 / 8.0 / ( sum + 0.2 );
    if ( pixel * 17.0 < 0.4 ) {
      float a = clayHash( id + 5.1 ) * 6.2831, b = clayHash( id + 9.7 ) * 2.0 - 1.0;
      vec3 along = normalize( vec3( cos( a ), b * 0.7, sin( a ) ) );
      vec3 over = normalize( cross( along, vec3( 0.31, 0.9, 0.17 ) ) );
      float mid = smoothstep( 0.0, 0.25, next - best );
      float drag = clayNoise( vec3( dot( q, over ) * 17.0, dot( q, along ) * 1.6, id.x + id.y * 3.0 + id.z * 7.0 ) )
        * ( 1.0 - smoothstep( 0.12, 0.4, pixel * 17.0 ) );
      float whorl = length( vec2( dot( q, over ), dot( q, along ) * 0.55 + 0.35 ) ) + 0.03 * clayNoise( p * 4.0 );
      // Coarser than the prints of the kit, or no pixel would show them from so far up
      float print = sin( whorl * 52.0 ) * ( 1.0 - smoothstep( 0.12, 0.42, pixel * 52.0 / 6.2831 ) )
        * step( 0.7, clayHash( id + 11.3 ) ) * ( 1.0 - smoothstep( 0.08, 0.2, best ) ) * mid;
      fine = mid * smoothstep( 0.35, 0.8, clayHash( id + 17.9 ) ) * drag * 0.03 + print * 0.03;
    }
    return - log( sum + 0.2 ) / 8.0 * 1.5;
  }
  float clayHeight( vec3 at, float pixel, out vec3 slope, out float fine ) {
    // Off the axes, or a flat side shows the rows that the dabs come in
    const mat3 turn = mat3( 0.73, 0.42, -0.54, -0.61, 0.75, -0.24, 0.31, 0.51, 0.8 );
    const vec3 squash = vec3( 1.3, 0.85, 1.15 );
    vec3 o = turn * at, s1, s2;
    float f1, f2;
    o += 0.34 * clayDrift( o * 0.8 );
    // Thumbed here, smoothed there
    float worked = smoothstep( -0.55, 0.5, clayNoise( o * 0.55 + 71.0 ) );
    float big = mix( 0.25, 1.0, worked ), small = 0.22 * mix( 1.0, 0.3, worked );
    float h = big * clayDabs( o * squash, pixel, s1, f1 ) + small * clayDabs( o * 2.7 + 5.0, pixel * 2.7, s2, f2 );
    slope = ( big * squash * s1 + small * 2.7 * s2 ) * turn;
    fine = big * f1 + small * f2;
    return h;
  }
  // The normal of a surface that is this much higher one pixel to the right, and one up
  vec3 clayBump( vec3 at, vec3 facing, vec2 rise ) {
    vec3 right = dFdx( at ), up = dFdy( at );
    vec3 r1 = cross( up, facing ), r2 = cross( facing, right );
    float det = dot( right, r1 );
    if ( abs( det ) < 1e-10 ) return facing;
    vec3 grad = sign( det ) * ( rise.x * r1 + rise.y * r2 );
    grad *= smoothstep( 0.08, 0.5, facing.z );
    grad /= max( 1.0, length( grad ) / ( abs( det ) * 0.7 + 1e-12 ) );
    return normalize( abs( det ) * facing - grad );
  }
`

const float = (value: number) => value.toFixed(4)

const vertexOf = ({ boil }: Clay) => /* glsl */ `$&
  vClay = position;
  #ifdef USE_INSTANCING
    vClay += instanceMatrix[ 3 ].xyz;
  #endif
  ${boil > 0 ? `transformed += clayDrift( position * 9.0 + uClayPose * vec3( 3.17, 1.91, 2.53 ) ) * ${float(boil)};` : ""}
`

const markedOf = ({ marks, deep, pressed, then }: Clay) => /* glsl */ `$&
  vec3 clayAt = vClay * ${float(marks)};
  vec3 clayRight = dFdx( clayAt ), clayUp = dFdy( clayAt );
  vec3 claySlope;
  float clayFine;
  float clayTone = clayHeight( clayAt, length( clayRight ) + length( clayUp ), claySlope, clayFine );
  vec2 clayRise = vec2( dot( claySlope, clayRight ), dot( claySlope, clayUp ) ) + vec2( dFdx( clayFine ), dFdy( clayFine ) );
  ${pressed ? `float clayLine = ${pressed}; clayRise += 0.02 * vec2( dFdx( clayLine ), dFdy( clayLine ) );` : ""}
  vec3 claySmooth = normal;
  normal = clayBump( - vViewPosition, normal, clayRise * ${float((deep * 0.3) / marks)} );
  // Kneaded unevenly, and dirtier in its hollows
  diffuseColor.rgb *= 1.0 + 0.1 * clayNoise( clayAt * 0.6 + 4.0 ) + 0.05 * clayNoise( clayAt * 1.7 );
  diffuseColor.rgb *= 1.0 - 0.22 * ( 1.0 - smoothstep( -0.12, 0.2, clayTone ) );
  ${then ?? ""}
`

const WAX = /* glsl */ `
  {
    // Much of the light here comes from no side at all, and would show none of the marks.
    outgoingLight *= max( 0.3, 1.0 + 1.1 * dot( normal - claySmooth, normalize( vec3( -0.6, 0.7, 0.25 ) ) ) );
    // Light goes a little way into clay: its shade is of a deeper colour and not grey, and its edges glow.
    float lum = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );
    float shade = 1.0 - smoothstep( 0.02, 0.55, lum );
    outgoingLight = max( mix( vec3( lum ), outgoingLight, 1.0 + 0.3 * shade ), 0.0 );
    outgoingLight += diffuseColor.rgb * ( 0.2 + lum ) * 0.35 * pow( 1.0 - saturate( normal.z ), 2.0 );
    // The dull gleam of what warm hands have smoothed
    float gleam = pow( saturate( dot( normal, normalize( vec3( -0.35, 0.55, 0.9 ) ) ) ), 22.0 );
    outgoingLight += ( 0.5 + 0.5 * diffuseColor.rgb ) * lum * 0.22 * gleam;
  }
  $&
`

/** The same material, made of clay if that was asked for. */
export const toClay = <Any extends Material>(
  material: Any,
  clay: Clay = THINGS,
): Any => {
  if (!isOn) return material
  const key = JSON.stringify(clay)
  changeShader(
    material,
    (before) => `${before} clay ${key}`,
    (shader) => {
      shader.uniforms.uClayPose = pose
      shader.vertexShader = replaceIn(
        `uniform float uClayPose;\nvarying vec3 vClay;\n${NOISE}\n${shader.vertexShader}`,
        "#include <begin_vertex>",
        vertexOf(clay),
      )
      shader.fragmentShader = replaceIn(
        replaceIn(
          `${NOISE}\n${MARKS}\n${shader.fragmentShader}`,
          "#include <normal_fragment_maps>",
          markedOf(clay),
        ),
        "#include <opaque_fragment>",
        WAX,
      )
    },
  )
  return material
}
