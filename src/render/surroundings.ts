import { FLAKES } from "./snow"
import {
  AdditiveBlending,
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
  type Object3D,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Floor, RoomMap } from "@/src/sim/world"
import { HIDDEN_PER_HEIGHT } from "@/src/shared/render/camera"
import type { Daylight } from "./daylight"
import { LAMPLIGHT } from "./shine"
import { toSpace } from "@/src/shared/render/space"
import { depthOf } from "./stairs"
import { WALL_THICKNESS } from "./view"
import { isOutside } from "./walls"

/*
 * The dark ground around a room, with the light that the room spills on it, and
 * faint rain falling over it in a storm. It is kept quiet, so that the room is
 * what one looks at. Rain falls on the floor of the street too, which is out
 * in it.
 */

/** Just under where the walls end, in tiles. */
const DEPTH = -0.11
/** Half its size, in tiles: past the edge of any window from any room. */
const REACH = 60

export type Surroundings = Readonly<{
  object: Object3D
  /** Goes around these rooms from now on, the first in the middle. */
  moveTo: (rooms: readonly RoomMap[]) => void
  /**
   * `seconds` is how long it has rained or snowed, for that to fall by, and `snow` how hard
   * it snows, from 0 to 1.
   */
  follow: (daylight: Daylight, seconds: number, snow?: number) => void
  /** Frees its materials. Its shapes are freed with all others of the scene. */
  dispose: () => void
}>

/** Just over the floor out of doors, under any mat on it. */
const RAIN_HEIGHT = 0.004

/** Rain over every floor out of doors, all in one. */
const rainShape = (floors: readonly Floor[]) =>
  mergeGeometries(
    floors.map((floor) => {
      const start = toSpace(floor)
      const end = toSpace({
        x: floor.x + floor.width,
        y: floor.y + floor.height,
      })
      const [width, depth] = [end.x - start.x, end.z - start.z]
      return new PlaneGeometry(width, depth)
        .rotateX(-Math.PI / 2)
        .translate(start.x + width / 2, RAIN_HEIGHT, start.z + depth / 2)
    }),
  )

/** Streaks of rain that run down the screen, as on the ground around rooms. */
const STREAKS = /* glsl */ `
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  // Rain that falls down the screen: so many columns to a tile across it.
  float streaks(vec2 at, float columns, float speed) {
    float across = (at.x + at.y * 0.12) * columns;
    float own = hash(floor(across) + columns);
    float down = fract(at.y * 0.35 + uSeconds * speed * (0.8 + 0.4 * own) + own * 17.0);
    return smoothstep(0.5, 0.1, abs(fract(across) - 0.5)) * step(0.5, own) *
           smoothstep(0.6, 0.95, down) * smoothstep(1.0, 0.97, down);
  }
`

/** `sets` are the rooms that can be in view at once, and `all` those that rain may fall in. */
export const createSurroundings = (
  sets: readonly (readonly RoomMap[])[],
  all: readonly RoomMap[] = sets.flat(),
): Surroundings => {
  const most = Math.max(
    1,
    ...sets.map((rooms) => rooms.flatMap(({ floors }) => floors).length),
  )
  const uniforms = {
    /** The middle of each floor with the walls around it, and half its size. */
    uFloors: { value: Array.from({ length: most }, () => new Vector4()) },
    uGround: { value: new Color() },
    uSpill: { value: new Color() },
    uRain: { value: 0 },
    uSnow: { value: 0 },
    uSeconds: { value: 0 },
  }
  const material = new ShaderMaterial({
    uniforms,
    // Left out of the depth, so that nothing shades it.
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vec4 place = modelMatrix * vec4(position, 1.0);
        vAt = place.xz;
        gl_Position = projectionMatrix * viewMatrix * place;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec4 uFloors[${most}];
      uniform vec3 uGround;
      uniform vec3 uSpill;
      uniform float uRain;
      uniform float uSnow;
      uniform float uSeconds;
      varying vec2 vAt;
      ${STREAKS}
      ${FLAKES}
      void main() {
        float away = 1000.0;
        for (int i = 0; i < ${most}; i++) {
          vec2 past = abs(vAt - uFloors[i].xy) - uFloors[i].zw;
          away = min(away, length(max(past, 0.0)));
        }
        // Light that spills out, and the soft shadow at the foot of the walls.
        float spill = 0.6 * exp(-away * away / 3.5) + 0.4 * exp(-away * 0.5);
        float shadow = 1.0 - 0.6 * exp(-away * 3.0);
        // The further from the room, the darker.
        float dim = 0.3 + 0.7 * exp(-away * 0.11);
        vec3 light = uGround * dim + uSpill * spill;
        if (uRain > 0.0) {
          // Across the screen and up it, as the camera looks from the south-east.
          vec2 at = vec2(vAt.x - vAt.y, -0.5 * (vAt.x + vAt.y)) * 0.7071;
          float rain = streaks(at, 9.0, 1.3) + 0.6 * streaks(at + 5.3, 15.0, 1.0);
          light += (light + uGround) * rain * 0.26 * uRain;
        }
        if (uSnow > 0.0) {
          vec2 at = vec2(vAt.x - vAt.y, -0.5 * (vAt.x + vAt.y)) * 0.7071;
          float snow = flakes(at, 2.2, 0.45) + 0.6 * flakes(at + 5.3, 3.4, 0.5);
          light += (light + uGround + 0.02) * snow * 0.7 * uSnow;
        }
        gl_FragColor = vec4(light * shadow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const object = new Mesh(
    new PlaneGeometry(2 * REACH, 2 * REACH).rotateX(-Math.PI / 2),
    material,
  )
  object.frustumCulled = false
  // Last of what is solid, so that none is worked out under the room.
  object.renderOrder = 1
  // One looks at what stands on it.
  object.raycast = () => {}

  /** Lighter than the ground's, as it falls past the lamp of the street. */
  /** 1 while the street is in view, and 0 when it isn't. */
  const outside = { value: 0 }
  const rainMaterial = new ShaderMaterial({
    uniforms: { ...uniforms, uOutside: outside },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vec4 place = modelMatrix * vec4(position, 1.0);
        vAt = place.xz;
        gl_Position = projectionMatrix * viewMatrix * place;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGround;
      uniform vec3 uSpill;
      uniform float uRain;
      uniform float uSnow;
      uniform float uSeconds;
      uniform float uOutside;
      varying vec2 vAt;
      ${STREAKS}
      ${FLAKES}
      void main() {
        if (uOutside == 0.0) discard;
        vec2 at = vec2(vAt.x - vAt.y, -0.5 * (vAt.x + vAt.y)) * 0.7071;
        float rain = streaks(at, 9.0, 1.3) + 0.6 * streaks(at + 5.3, 15.0, 1.0);
        vec3 light = (uGround + uSpill * 2.0 + 0.015) * rain * 0.3 * uRain;
        float snow = flakes(at, 2.2, 0.45) + 0.6 * flakes(at + 5.3, 3.4, 0.5);
        light += (uGround + uSpill * 2.0 + 0.03) * snow * uSnow;
        gl_FragColor = vec4(light, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const outdoors = [...new Set(all.flatMap(({ floors }) => floors))].filter(
    ({ kind }) => isOutside(kind),
  )
  const rain =
    outdoors.length > 0 ? new Mesh(rainShape(outdoors), rainMaterial) : null
  if (rain) {
    rain.name = "rain on the street"
    rain.frustumCulled = false
    // Over the floor and what lies on it, under people
    rain.renderOrder = 2
    rain.raycast = () => {}
    // Always drawn, so that its shader is made while loading: see `uOutside`
    object.add(rain)
  }
  return {
    object,
    moveTo(rooms) {
      // First of all where stairs go down through a floor, so that they are drawn over it
      const isOverStairs = rooms.some(
        ({ stairs, descent }) =>
          descent !== undefined ||
          stairs?.some(({ leads }) => leads === "down"),
      )
      object.renderOrder = isOverStairs ? -2 : 1
      // A floor that lies lower is seen further down the picture
      const floors = rooms.flatMap((room) =>
        room.floors.map((floor) => ({
          ...floor,
          by: depthOf(room) * HIDDEN_PER_HEIGHT,
        })),
      )
      uniforms.uFloors.value.forEach((value, index) => {
        // Fewer have their last one again.
        const floor = floors[Math.min(index, floors.length - 1)]
        const start = toSpace(floor)
        const half = toSpace({ x: floor.width / 2, y: floor.height / 2 })
        value.set(
          start.x + half.x + floor.by,
          start.z + half.z + floor.by,
          half.x + WALL_THICKNESS,
          half.z + WALL_THICKNESS,
        )
      })
      const { x, y } = uniforms.uFloors.value[0]
      object.position.set(x, DEPTH, y)
      if (rain) {
        // Where it is, wherever the ground goes
        rain.position.set(-x, -DEPTH, -y)
        outside.value = floors.some(({ kind }) => isOutside(kind)) ? 1 : 0
      }
    },
    follow({ outside, lamps, key, sky, rain }, seconds, snow = 0) {
      uniforms.uRain.value = rain
      uniforms.uSnow.value = snow
      uniforms.uSeconds.value = seconds
      uniforms.uGround.value.copy(outside)
      uniforms.uSpill.value
        .set(LAMPLIGHT)
        .multiplyScalar(0.07 * lamps)
        .add(sky.color.clone().multiplyScalar(0.022 * key.strength))
    },
    dispose() {
      material.dispose()
      rainMaterial.dispose()
    },
  }
}
