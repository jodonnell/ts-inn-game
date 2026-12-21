import {
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
  type Object3D,
} from "three"
import type { RoomMap } from "@/src/sim/world"
import type { Daylight } from "./daylight"
import { LAMPLIGHT } from "./shine"
import { toSpace } from "./space"
import { WALL_THICKNESS } from "./view"

/*
 * The dark ground around a room, with the light that the room spills on it, and
 * faint rain falling over it in a storm. It is kept quiet, so that the room is
 * what one looks at.
 */

/** Just under where the walls end, in tiles. */
const DEPTH = -0.11
/** Half its size, in tiles: past the edge of any window from any room. */
const REACH = 60

export type Surroundings = Readonly<{
  object: Object3D
  /** Goes around these rooms from now on, the first in the middle. */
  moveTo: (rooms: readonly RoomMap[]) => void
  /** `seconds` is how long it has rained, for the rain to fall by. */
  follow: (daylight: Daylight, seconds: number) => void
  /** Frees its material. Its shape is freed with all others of the scene. */
  dispose: () => void
}>

/** `sets` are the rooms that can be in view at once. */
export const createSurroundings = (
  sets: readonly (readonly RoomMap[])[],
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
      uniform float uSeconds;
      varying vec2 vAt;
      float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      // Rain that falls down the screen: so many columns to a tile across it.
      float streaks(vec2 at, float columns, float speed) {
        float across = (at.x + at.y * 0.12) * columns;
        float own = hash(floor(across) + columns);
        float down = fract(at.y * 0.35 + uSeconds * speed * (0.8 + 0.4 * own) + own * 17.0);
        return smoothstep(0.5, 0.1, abs(fract(across) - 0.5)) * step(0.5, own) *
               smoothstep(0.6, 0.95, down) * smoothstep(1.0, 0.97, down);
      }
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
  return {
    object,
    moveTo(rooms) {
      const floors = rooms.flatMap((room) => room.floors)
      uniforms.uFloors.value.forEach((value, index) => {
        // Fewer have their last one again.
        const floor = floors[Math.min(index, floors.length - 1)]
        const start = toSpace(floor)
        const half = toSpace({ x: floor.width / 2, y: floor.height / 2 })
        value.set(
          start.x + half.x,
          start.z + half.z,
          half.x + WALL_THICKNESS,
          half.z + WALL_THICKNESS,
        )
      })
      const { x, y } = uniforms.uFloors.value[0]
      object.position.set(x, DEPTH, y)
    },
    follow({ outside, lamps, key, sky, rain }, seconds) {
      uniforms.uRain.value = rain
      uniforms.uSeconds.value = seconds
      uniforms.uGround.value.copy(outside)
      uniforms.uSpill.value
        .set(LAMPLIGHT)
        .multiplyScalar(0.07 * lamps)
        .add(sky.color.clone().multiplyScalar(0.022 * key.strength))
    },
    dispose: () => material.dispose(),
  }
}
