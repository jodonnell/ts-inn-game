import {
  Color,
  MathUtils,
  Vector2,
  Vector3,
  Vector4,
  type Material,
} from "three"
import type { Daylight } from "./daylight"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"
import type { SpacePoint } from "@/src/shared/render/space"
import { GLASS, type Opening } from "./windowsAndLamps"

/*
 * The light that windows let into a room. One directional light of the scene
 * is the sun or moon: in the shader of everything that is lit, it only counts
 * where it came through the glass of a window. So it falls over furniture and
 * people too, and has their shadows in it. Each window also gives off a little
 * light of its own, for the sky outside, and one of them that of a neon sign too.
 */

/** Which of the scene's directional lights it is, counting from 0. */
const SUN_INDEX = 1

const number = (value: number) => value.toFixed(4)

/**
 * The windows that a material goes through, and whether each lights only the
 * room it is in, as for what may be in any room: the rooms themselves have
 * their own, and go through only those.
 */
const shared = (windows: number, isInRooms: boolean) => /* glsl */ `
  uniform vec4 uOpenings[${windows}];
  uniform vec2 uWalls[${windows}];
  ${isInRooms ? `uniform vec4 uWindowRooms[${windows}];` : ""}
  uniform vec2 uSunShift;
  uniform vec3 uWindowGlow;
  uniform vec3 uNeon;
  uniform vec3 uNeonAt;
  uniform vec3 uPaneHigh;
  uniform vec3 uPaneLow;
  varying vec3 vPlace;

  // Whether a window lights this place: west, north, east and south of its room.
  bool isLitBy(int i) {
    ${
      isInRooms
        ? `vec4 room = uWindowRooms[i];
    return vPlace.x >= room.x && vPlace.x <= room.z &&
           vPlace.z >= room.y && vPlace.z <= room.w;`
        : "return true;"
    }
  }

  // How much of the sun comes through a window to this place, from 0 to 1.
  float sunThroughWindows() {
    float sun = 0.0;
    for (int i = 0; i < ${windows}; i++) {
      if (!isLitBy(i)) continue;
      bool facesEast = uWalls[i].y > 0.5;
      // Back along the light to the wall: how far it has fallen since.
      float fall = facesEast
        ? (vPlace.x - uWalls[i].x) / uSunShift.x
        : (vPlace.z - uWalls[i].x) / uSunShift.y;
      if (fall <= 0.0) continue;
      vec2 at = vec2(
        facesEast ? vPlace.z - uSunShift.y * fall : vPlace.x - uSunShift.x * fall,
        vPlace.y + fall
      );
      vec4 opening = uOpenings[i];
      vec2 low = opening.xz, high = opening.yw;
      // Its edges are softer the further it has come.
      vec2 soft = vec2(0.01 + 0.018 * fall);
      vec2 inside = smoothstep(low - soft, low + soft, at) *
                    (1.0 - smoothstep(high - soft, high + soft, at));
      vec2 fromBar = abs(at - 0.5 * (low + high));
      vec2 bar = vec2(${number(GLASS.bar / 2)});
      vec2 past = mix(vec2(0.1), vec2(1.0), smoothstep(bar - soft, bar + soft, fromBar));
      sun += inside.x * inside.y * past.x * past.y;
    }
    return min(sun, 1.0);
  }

  // Soft light from the windows themselves on a surface that faces this way.
  vec3 glowOfWindows(vec3 facing) {
    vec3 light = vec3(0.0);
    for (int i = 0; i < ${windows}; i++) {
      if (!isLitBy(i)) continue;
      vec4 opening = uOpenings[i];
      bool facesEast = uWalls[i].y > 0.5;
      float along = 0.5 * (opening.x + opening.y);
      float up = 0.5 * (opening.z + opening.w);
      vec3 middle = facesEast
        ? vec3(uWalls[i].x, up, along)
        : vec3(along, up, uWalls[i].x);
      vec3 towards = middle - vPlace;
      float away = dot(towards, towards);
      towards /= sqrt(away + 0.0001);
      float out_ = max(0.0, -(facesEast ? towards.x : towards.z));
      float size = max(0.0, opening.y - opening.x) * (opening.w - opening.z);
      // It is as wide as a window, so it reaches round corners a little.
      float met = max(0.0, (dot(facing, towards) + 0.25) / 1.25);
      // The sign is only seen from the one window whose middle this is.
      vec3 color = uWindowGlow + uNeon * step(distance(middle, uNeonAt), 0.1);
      light += color * size * out_ * met / (away + 0.35);
    }
    return light;
  }

  // What is seen of the windows in something glossy, looking along this way.
  vec3 shineOfWindows(vec3 way) {
    vec3 shine = vec3(0.0);
    for (int i = 0; i < ${windows}; i++) {
      if (!isLitBy(i)) continue;
      bool facesEast = uWalls[i].y > 0.5;
      float off = facesEast ? vPlace.x - uWalls[i].x : vPlace.z - uWalls[i].x;
      float speed = -(facesEast ? way.x : way.z);
      if (off <= 0.0 || speed <= 0.01) continue;
      float far = off / speed;
      vec3 seen = vPlace + way * far;
      vec2 at = vec2(facesEast ? seen.z : seen.x, seen.y);
      vec4 opening = uOpenings[i];
      // It is blurred more the further it is.
      vec2 soft = vec2(0.05 + 0.07 * far);
      vec2 inside = smoothstep(opening.xz - soft, opening.xz + soft, at) *
                    (1.0 - smoothstep(opening.yw - soft, opening.yw + soft, at));
      float up = clamp((at.y - opening.z) / max(0.01, opening.w - opening.z), 0.0, 1.0);
      shine += mix(uPaneLow, uPaneHigh, up) * inside.x * inside.y;
    }
    return shine;
  }
`

/** A room in view, with its windows and where it is, to light only it. */
export type WindowRoom = Readonly<{
  room: object
  openings: readonly Opening[]
  /** West, north, east and south, in space. */
  bounds: Readonly<{ x: number; y: number; z: number; w: number }>
}>

export type WindowLight = Readonly<{
  /**
   * Has the light of windows fall on everything of this material. The shader
   * has `WINDOW_LIGHT` defined while there is any. With a room, it is lit only
   * by the windows of that room, and otherwise by those of the room each
   * place of it is in.
   */
  light: (material: Material, room?: object) => void
  /** Leaves the light of windows out, or puts it back. */
  setPlain: (plain: boolean) => void
  /** Lets in light through the windows of these rooms, shown from now on. */
  setOpenings: (rooms: readonly WindowRoom[]) => void
  follow: (daylight: Daylight) => void
  /** Has light of this colour, black for none, come in by the window whose middle is here. */
  shineIn: (middle: SpacePoint, color: Color) => void
}>

/**
 * How much of a window is seen in what is glossy. Where the sun itself comes in,
 * all of it would look like a stain beside that; by the moon it is welcome.
 */
const sheenBeside = (sun: number) => 1 - 0.5 * MathUtils.smoothstep(sun, 3, 12)

/**
 * `perRoom` is how many windows a room can have, and `most` how many the rooms
 * in view can have together. Every shader works out as many, so that none is
 * made again for other rooms.
 */
export const createWindowLight = (
  perRoom: number,
  lightsFragment: string,
  most = perRoom,
): WindowLight => {
  const common = {
    uSunShift: { value: new Vector2(1, 1) },
    uWindowGlow: { value: new Color() },
    uNeon: { value: new Color(0) },
    uNeonAt: { value: new Vector3() },
    uPaneHigh: { value: new Color() },
    uPaneLow: { value: new Color() },
  }
  const windowsOf = (count: number) => ({
    uOpenings: { value: Array.from({ length: count }, () => new Vector4()) },
    uWalls: { value: Array.from({ length: count }, () => new Vector2()) },
    uWindowRooms: {
      value: Array.from({ length: count }, () => new Vector4()),
    },
  })
  /** Of what may be in any room */
  const anywhere = windowsOf(most)
  /** Of each room that has its own */
  const ofRooms = new Map<
    object,
    ReturnType<typeof windowsOf> & { materials: Set<Material> }
  >()
  const open = (
    { uOpenings, uWalls, uWindowRooms }: ReturnType<typeof windowsOf>,
    openings: readonly (Opening & Pick<WindowRoom, "bounds">)[],
  ) => {
    uOpenings.value.forEach((value, index) => {
      const opening = openings[index]
      if (opening) {
        const { from, to, bottom, top } = opening
        value.set(from, to, bottom, top)
      } else {
        // Nothing is past its start and before its end.
        value.set(1, -1, 1, -1)
      }
    })
    uWalls.value.forEach((value, index) => {
      const opening = openings[index]
      value.set(opening?.wall ?? 0, opening?.facing === "east" ? 1 : 0)
    })
    uWindowRooms.value.forEach((value, index) => {
      const bounds = openings[index]?.bounds
      if (bounds) value.copy(bounds)
    })
  }
  const lights = [
    [
      "getDirectionalLightInfo( directionalLight, directLight );",
      `$&
      #if UNROLLED_LOOP_INDEX == ${SUN_INDEX}
        directLight.color *= throughWindows;
        directLight.visible = throughWindows > 0.0;
      #endif`,
    ],
    [
      "IncidentLight directLight;",
      "$&\nfloat throughWindows = sunThroughWindows();",
    ],
    [
      "vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );",
      "$&\nirradiance += glowOfWindows( inverseTransformDirection( geometryNormal, viewMatrix ) );",
    ],
  ].reduce((code, [part, by]) => replaceIn(code, part, by), lightsFragment)

  const lit = new Set<Material>()
  let isPlain = false

  return {
    light(material, room) {
      lit.add(material)
      const own =
        room &&
        (ofRooms.get(room) ?? {
          ...windowsOf(perRoom),
          materials: new Set<Material>(),
        })
      if (room && own) {
        ofRooms.set(room, own)
        own.materials.add(material)
      }
      // Rooms can go before the inn does.
      material.addEventListener("dispose", () => {
        lit.delete(material)
        own?.materials.delete(material)
        if (room && own?.materials.size === 0) ofRooms.delete(room)
      })
      const count = own ? perRoom : most
      // Each kind is made once, and kept while the other is drawn with.
      const keyOf = (before: string) =>
        `${isPlain ? "plain" : `windows ${count} ${own ? "own" : "any"}`} ${before}`
      changeShader(material, keyOf, (shader) => {
        if (isPlain) return
        const { uOpenings, uWalls, uWindowRooms } = own ?? anywhere
        Object.assign(shader.uniforms, common, {
          ...{ uOpenings, uWalls, uWindowRooms },
        })
        shader.vertexShader = replaceIn(
          `varying vec3 vPlace;\n${shader.vertexShader}`,
          "#include <project_vertex>",
          "$&\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        )
        shader.fragmentShader = replaceIn(
          replaceIn(
            `#define WINDOW_LIGHT\n${shader.fragmentShader}`,
            "#include <common>",
            `$&\n${shared(count, !own)}`,
          ),
          "#include <lights_fragment_begin>",
          lights,
        )
      })
    },
    setPlain(plain) {
      if (plain === isPlain) return
      isPlain = plain
      for (const material of lit) material.needsUpdate = true
    },
    setOpenings(inView) {
      const each = (rooms: readonly WindowRoom[]) =>
        rooms.flatMap(({ openings, bounds }) =>
          openings.map((opening) => ({ ...opening, bounds })),
        )
      open(anywhere, each(inView))
      ofRooms.forEach((uniforms, room) => {
        open(uniforms, each(inView.filter((one) => one.room === room)))
      })
    },
    shineIn(middle, color) {
      common.uNeonAt.value.copy(middle)
      common.uNeon.value.copy(color)
    },
    follow({ shift, sun, glow, pane }) {
      common.uSunShift.value.set(shift.x, shift.z)
      common.uWindowGlow.value.copy(glow.color).multiplyScalar(glow.strength)
      const sheen = sheenBeside(sun.strength)
      common.uPaneHigh.value.copy(pane.high).multiplyScalar(sheen)
      common.uPaneLow.value.copy(pane.low).multiplyScalar(sheen)
    },
  }
}
