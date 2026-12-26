import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three"
import { randomFrom } from "@/src/shared/sim/random"
import { createCamera } from "@/src/shared/render/camera"
import type { Daylight } from "./daylight"
import type { Opening } from "./windowsAndLamps"

/*
 * Dust that floats in the light of the sun, from each window down to the floor. Where
 * each mote is goes by the time alone, and all of it is worked out by the graphics card.
 */

/** So many motes for a window a tile wide. */
const MOTES = 34
/** How large they are, in tiles, and how bright. */
const SIZE = { from: 0.016, to: 0.03 }
const STRENGTH = 0.5
/** How strong the sun has to be for any to be seen, and for all to be: never the moon. */
const SUN = { from: 4, full: 11 }

/** A window, with how far east and south the floor under it goes. */
export type SunnyWindow = Readonly<{
  opening: Opening
  east: number
  south: number
}>

/** Each mote is a triangle, with a round spot of light in it. */
const CORNERS = [
  [-1.75, -1],
  [1.75, -1],
  [0, 2],
] as const

export const dustShape = (windows: readonly SunnyWindow[]): BufferGeometry => {
  const corners: number[] = []
  const openings: number[] = []
  const walls: number[] = []
  const motes: number[] = []
  for (const { opening, east, south } of windows) {
    const { facing, wall, from, to, bottom, top } = opening
    const random = randomFrom(Math.round(100 * (from + 7 * wall)))
    random()
    const count = Math.ceil(MOTES * (to - from))
    for (let i = 0; i < count; i += 1) {
      const mote = [random(), random(), random(), random()]
      const size = MathUtils.lerp(SIZE.from, SIZE.to, random())
      for (const [x, y] of CORNERS) {
        corners.push(x * size, y * size, size)
        openings.push(from, to, bottom, top)
        walls.push(wall, facing === "east" ? 1 : 0, east, south)
        motes.push(...mote)
      }
    }
  }
  const attribute = (values: number[], size: number) =>
    new Float32BufferAttribute(values, size)
  return new BufferGeometry()
    .setAttribute("position", attribute(corners, 3))
    .setAttribute("opening", attribute(openings, 4))
    .setAttribute("wall", attribute(walls, 4))
    .setAttribute("mote", attribute(motes, 4))
}

export const createDust = () => {
  const { quaternion } = createCamera()
  const uniforms = {
    uShift: { value: new Vector2(1, 1) },
    uLight: { value: new Color(0) },
    uSeconds: { value: 0 },
    uRight: { value: new Vector3(1, 0, 0).applyQuaternion(quaternion) },
    uUp: { value: new Vector3(0, 1, 0).applyQuaternion(quaternion) },
  }
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform vec2 uShift;
      uniform float uSeconds;
      uniform vec3 uRight;
      uniform vec3 uUp;
      // The window: along from, along to, bottom and top. Then its wall, and which way
      // that faces, with where the floor ends in the east and the south.
      attribute vec4 opening;
      attribute vec4 wall;
      attribute vec4 mote;
      varying vec2 vAt;
      varying float vSeen;
      void main() {
        // Slowly down the light and across it, and in again at the other end.
        float pace = 0.6 + 0.8 * mote.w;
        float down = fract(mote.x + uSeconds * 0.011 * pace);
        float across = fract(mote.y + uSeconds * 0.007 * (mote.z - 0.5));
        float up = fract(mote.z + 0.05 * sin(uSeconds * 0.23 * pace + 40.0 * mote.w));
        float fall = down * opening.w;
        float along = mix(opening.x, opening.y, across) +
                      0.04 * sin(uSeconds * 0.4 * pace + 30.0 * mote.x);
        vec2 start = wall.y > 0.5 ? vec2(wall.x, along) : vec2(along, wall.x);
        vec2 at = start + uShift * fall;
        float high = mix(opening.z, opening.w, up) - fall;
        vec3 place = vec3(at.x, high, at.y);
        // None in the floor, past the low walls, or where one comes in and goes.
        vec2 inside = smoothstep(vec2(0.0), vec2(0.3), wall.zw - at);
        vSeen = smoothstep(0.03, 0.25, high) * inside.x * inside.y *
                smoothstep(0.0, 0.12, down) * smoothstep(1.0, 0.8, down) *
                smoothstep(0.0, 0.1, across) * smoothstep(1.0, 0.9, across) *
                smoothstep(0.0, 0.08, up) * smoothstep(1.0, 0.92, up);
        // It turns, and so catches the light now and then.
        vSeen *= 0.45 + 0.55 * sin(uSeconds * (0.5 + mote.w) + 50.0 * mote.y);
        vAt = position.xy / position.z;
        place += uRight * position.x + uUp * position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      varying vec2 vAt;
      varying float vSeen;
      void main() {
        float spot = 1.0 - smoothstep(0.2, 1.0, length(vAt));
        if (spot * vSeen <= 0.0) discard;
        gl_FragColor = vec4(uLight * spot * vSeen, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  return {
    material,
    /** With `seconds` for it to float by. */
    follow({ sun, shift, rain }: Daylight, seconds: number) {
      const shines = MathUtils.smoothstep(sun.strength, SUN.from, SUN.full)
      uniforms.uShift.value.set(shift.x, shift.z)
      uniforms.uSeconds.value = seconds
      uniforms.uLight.value
        .copy(sun.color)
        .multiplyScalar(STRENGTH * shines * (1 - rain))
    },
  }
}
