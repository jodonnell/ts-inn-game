import { Color, MathUtils, Vector2, Vector4, type Material } from "three"
import type { Daylight } from "./daylight"
import { replaceIn } from "./shaders"
import { GLASS, type Opening } from "./wallThings"

/*
 * The light that windows let into a room. One directional light of the scene
 * is the sun or moon: in the shader of everything that is lit, it only counts
 * where it came through the glass of a window. So it falls over furniture and
 * people too, and has their shadows in it. Each window also gives off a little
 * light of its own, for the sky outside.
 */

/** Which of the scene's directional lights it is, counting from 0. */
const SUN_INDEX = 1

const number = (value: number) => value.toFixed(4)

const shared = (windows: number) => /* glsl */ `
  uniform vec4 uOpenings[${windows}];
  uniform vec2 uWalls[${windows}];
  uniform vec2 uSunShift;
  uniform vec3 uWindowGlow;
  uniform vec3 uPaneHigh;
  uniform vec3 uPaneLow;
  varying vec3 vPlace;

  // How much of the sun comes through a window to this place, from 0 to 1.
  float sunThroughWindows() {
    float sun = 0.0;
    for (int i = 0; i < ${windows}; i++) {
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
    float light = 0.0;
    for (int i = 0; i < ${windows}; i++) {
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
      light += size * out_ * met / (away + 0.35);
    }
    return uWindowGlow * light;
  }

  // What is seen of the windows in something glossy, looking along this way.
  vec3 shineOfWindows(vec3 way) {
    vec3 shine = vec3(0.0);
    for (int i = 0; i < ${windows}; i++) {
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

export type WindowLight = Readonly<{
  /**
   * Has the light of windows fall on everything of this material. The shader
   * has `WINDOW_LIGHT` defined while there is any.
   */
  light: (material: Material) => void
  /** Leaves the light of windows out, or puts it back. */
  setPlain: (plain: boolean) => void
  /** Lets in light through these, of a room that is shown from now on. */
  setOpenings: (openings: readonly Opening[]) => void
  follow: (daylight: Daylight) => void
}>

/**
 * How much of a window is seen in what is glossy. Where the sun itself comes in,
 * all of it would look like a stain beside that; by the moon it is welcome.
 */
const sheenBeside = (sun: number) => 1 - 0.5 * MathUtils.smoothstep(sun, 3, 12)

/**
 * `most` is how many windows a room can have. Every shader works out as many,
 * so that none is made again for another room.
 */
export const createWindowLight = (
  most: number,
  lightsFragment: string,
): WindowLight => {
  const uniforms = {
    uOpenings: { value: Array.from({ length: most }, () => new Vector4()) },
    uWalls: { value: Array.from({ length: most }, () => new Vector2()) },
    uSunShift: { value: new Vector2(1, 1) },
    uWindowGlow: { value: new Color() },
    uPaneHigh: { value: new Color() },
    uPaneLow: { value: new Color() },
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

  const lit: Material[] = []
  let isPlain = false

  return {
    light(material) {
      lit.push(material)
      /** What the material itself adds to its shader. */
      const own = material.onBeforeCompile.bind(material)
      const ownKey = material.customProgramCacheKey()
      material.onBeforeCompile = (shader, renderer) => {
        own(shader, renderer)
        if (isPlain) return
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = replaceIn(
          `varying vec3 vPlace;\n${shader.vertexShader}`,
          "#include <project_vertex>",
          "$&\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        )
        shader.fragmentShader = replaceIn(
          replaceIn(
            `#define WINDOW_LIGHT\n${shader.fragmentShader}`,
            "#include <common>",
            `$&\n${shared(most)}`,
          ),
          "#include <lights_fragment_begin>",
          lights,
        )
      }
      // Each kind is made once, and kept while the other is drawn with.
      material.customProgramCacheKey = () =>
        `${isPlain ? "plain" : `windows ${most}`} ${ownKey}`
    },
    setPlain(plain) {
      if (plain === isPlain) return
      isPlain = plain
      for (const material of lit) material.needsUpdate = true
    },
    setOpenings(openings) {
      uniforms.uOpenings.value.forEach((value, index) => {
        const opening = openings[index]
        if (opening) {
          const { from, to, bottom, top } = opening
          value.set(from, to, bottom, top)
        } else {
          // Nothing is past its start and before its end.
          value.set(1, -1, 1, -1)
        }
      })
      uniforms.uWalls.value.forEach((value, index) => {
        const opening = openings[index]
        value.set(opening?.wall ?? 0, opening?.facing === "east" ? 1 : 0)
      })
    },
    follow({ shift, sun, glow, pane }) {
      uniforms.uSunShift.value.set(shift.x, shift.z)
      uniforms.uWindowGlow.value.copy(glow.color).multiplyScalar(glow.strength)
      const sheen = sheenBeside(sun.strength)
      uniforms.uPaneHigh.value.copy(pane.high).multiplyScalar(sheen)
      uniforms.uPaneLow.value.copy(pane.low).multiplyScalar(sheen)
    },
  }
}
