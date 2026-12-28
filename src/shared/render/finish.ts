import {
  DepthTexture,
  FloatType,
  GLSL3,
  Matrix4,
  NearestFilter,
  NoBlending,
  RawShaderMaterial,
  RGBFormat,
  RGFormat,
  ShaderMaterial,
  UnsignedInt101111Type,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type OrthographicCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three"
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js"
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js"
import { boilAt, inClay } from "./clay"
import type { Quality } from "./quality"

/*
 * What is done to the picture after it is drawn: soft shade where things meet
 * (ambient occlusion), a glow around what is brighter than white, and then
 * colour as film has it. Adapted from Hue And Me.
 *
 * The whole picture goes through one pass at full size. Shade and glow are
 * worked out on smaller ones.
 */

/** What glows (brighter than this), and how much of each size of glow, smallest first. */
const BLOOM = {
  threshold: 1.1,
  shares: [0.24, 0.18, 0.24, 0.28],
} as const
const SHADE = {
  radius: 0.55,
  distanceExponent: 1.3,
  thickness: 0.7,
  samples: 8,
  scale: 1.3,
}

/** What is as bright as this, before its exposure, glows. Paint has to stay under it to be read. */
export const GLOWS_FROM = BLOOM.threshold

/** How bright the picture is. */
export const EXPOSURE = 1.12

/** Compact colour, brighter than white allowed: half the size of half floats. */
const COLOR = { format: RGBFormat, type: UnsignedInt101111Type } as const

/** The shade is worked out with a pattern of directions this many pixels square. */
const PATTERN = 5

/**
 * Smooths the grain of the shade away. Its pattern repeats every `PATTERN`
 * pixels, so the average of that many square has none left. Pixels off this
 * one's surface don't count, so shade stays on its own side of an edge. It
 * stands in for `GTAOPass`'s own smoothing, which writes to `tNormal` and
 * `cameraProjectionMatrixInverse`: unused here, but they must exist.
 */
const createSmoothing = () =>
  new ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null as Texture | null },
      tDepth: { value: null as Texture | null },
      tNormal: { value: null as Texture | null },
      resolution: { value: new Vector2(1, 1) },
      cameraProjectionMatrixInverse: { value: new Matrix4() },
      uRange: { value: 1 },
    },
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform vec2 resolution;
      uniform float uRange;
      varying vec2 vUv;
      float depthAt(vec2 offset) {
        return textureLod(tDepth, vUv + offset / resolution, 0.0).r * uRange;
      }
      // The gentler slope of the two sides: the other may be over an edge.
      float slope(float before, float here, float after) {
        float a = here - before;
        float b = after - here;
        return abs(a) < abs(b) ? a : b;
      }
      void main() {
        float here = depthAt(vec2(0.0));
        // Nothing is there but the ground around the room.
        if (here >= uRange) {
          gl_FragColor = vec4(1.0, here, 0.0, 1.0);
          return;
        }
        vec2 lean = vec2(
          slope(depthAt(vec2(-1.0, 0.0)), here, depthAt(vec2(1.0, 0.0))),
          slope(depthAt(vec2(0.0, -1.0)), here, depthAt(vec2(0.0, 1.0)))
        );
        float shade = 0.0;
        float total = 0.0;
        const int reach = ${(PATTERN - 1) / 2};
        for (int y = -reach; y <= reach; y++) {
          for (int x = -reach; x <= reach; x++) {
            vec2 offset = vec2(float(x), float(y));
            float off = depthAt(offset) - here - dot(lean, offset);
            float weight = 1.0 / (1.0 + off * off * 2500.0);
            shade += textureLod(tDiffuse, vUv + offset / resolution, 0.0).r * weight;
            total += weight;
          }
        }
        // With its depth, for the last pass to tell surfaces apart by.
        gl_FragColor = vec4(shade / total, here, 0.0, 1.0);
      }
    `,
  })

/** Shade worked out at a third of the size, for the last pass to lay over the picture. */
class ShadePass extends GTAOPass {
  constructor(scene: Scene, camera: Camera) {
    super(scene, camera, 1, 1)
    this.output = GTAOPass.OUTPUT.Off
    // Its own smoothing compares a few scattered pixels, which leaves grain.
    this.pdMaterial.dispose()
    this.pdMaterial = createSmoothing()
    this.pdMaterial.uniforms.tDiffuse.value = this.gtaoRenderTarget.texture
    // Its result has depth in it, which needs to be exact.
    const { texture } = this.pdRenderTarget
    texture.format = RGFormat
    texture.type = FloatType
    texture.minFilter = texture.magFilter = NearestFilter
  }

  draw(renderer: WebGLRenderer, unused: WebGLRenderTarget) {
    const { near, far } = this.camera as OrthographicCamera
    this.pdMaterial.uniforms.uRange.value = far - near
    this.render(renderer, unused, unused, 0, false)
  }

  override dispose() {
    super.dispose()
    this.gtaoMaterial.dispose()
    this.blendMaterial.dispose()
  }
}

/** Sizes of the glow, each half the one before, from an eighth of the picture. */
const GLOWS = BLOOM.shares.length

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const FLAT = {
  blending: NoBlending,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
} as const

/**
 * The glow: what is brighter than white, shrunk by halves and then added back
 * up from the widest. Small pictures throughout, and few reads of each.
 */
const createGlow = () => {
  const targets = Array.from({ length: GLOWS }, () => [
    new WebGLRenderTarget(1, 1, { ...COLOR, depthBuffer: false }),
    new WebGLRenderTarget(1, 1, { ...COLOR, depthBuffer: false }),
  ])
  const shrink = new ShaderMaterial({
    ...FLAT,
    uniforms: {
      tFrom: { value: null as Texture | null },
      uStep: { value: new Vector2() },
      uFirst: { value: 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tFrom;
      uniform vec2 uStep;
      uniform float uFirst;
      varying vec2 vUv;
      vec3 at(float x, float y) {
        vec3 c = texture2D(tFrom, vUv + vec2(x, y) * uStep).rgb;
        // Only what's brighter than white glows.
        float light = dot(c, vec3(0.299, 0.587, 0.114));
        return uFirst > 0.0 ? c * smoothstep(${BLOOM.threshold.toFixed(2)}, ${(BLOOM.threshold + 0.01).toFixed(2)}, light) : c;
      }
      void main() {
        vec3 sum = at(0.0, 0.0) * 4.0;
        sum += at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
        sum += (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0;
        gl_FragColor = vec4(sum / 16.0, 1.0);
      }
    `,
  })
  const grow = new ShaderMaterial({
    ...FLAT,
    uniforms: {
      tOwn: { value: null as Texture | null },
      tWider: { value: null as Texture | null },
      uStep: { value: new Vector2() },
      uShare: { value: new Vector2() },
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tOwn;
      uniform sampler2D tWider;
      uniform vec2 uStep;
      uniform vec2 uShare;
      varying vec2 vUv;
      vec3 at(float x, float y) {
        return texture2D(tWider, vUv + vec2(x, y) * uStep).rgb;
      }
      void main() {
        vec3 sum = at(0.0, 0.0) * 4.0;
        sum += at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
        sum += (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0;
        gl_FragColor = vec4(texture2D(tOwn, vUv).rgb * uShare.x + sum / 16.0 * uShare.y, 1.0);
      }
    `,
  })
  const quad = new FullScreenQuad(shrink)
  return {
    texture: targets[0][1].texture,
    setSize(width: number, height: number) {
      targets.forEach((pair, i) => {
        const by = 8 * 2 ** i
        for (const target of pair) {
          target.setSize(
            Math.max(1, Math.round(width / by)),
            Math.max(1, Math.round(height / by)),
          )
        }
      })
    },
    render(renderer: WebGLRenderer, from: WebGLRenderTarget) {
      let source = from
      quad.material = shrink
      for (const [i, [small]] of targets.entries()) {
        shrink.uniforms.tFrom.value = source.texture
        // (Between pixels, so each read is the average of four.)
        shrink.uniforms.uStep.value.set(1 / source.width, 1 / source.height)
        shrink.uniforms.uFirst.value = i === 0 ? 1 : 0
        renderer.setRenderTarget(small)
        quad.render(renderer)
        source = small
      }
      quad.material = grow
      for (let i = GLOWS - 2; i >= 0; i--) {
        const wider = i === GLOWS - 2 ? targets[i + 1][0] : targets[i + 1][1]
        grow.uniforms.tOwn.value = targets[i][0].texture
        grow.uniforms.tWider.value = wider.texture
        grow.uniforms.uStep.value.set(1 / wider.width, 1 / wider.height)
        // The wider glows count for a little more, as light scattered in a lens.
        grow.uniforms.uShare.value.set(
          BLOOM.shares[i],
          i === GLOWS - 2 ? BLOOM.shares[i + 1] : 1,
        )
        renderer.setRenderTarget(targets[i][1])
        quad.render(renderer)
      }
    },
    dispose() {
      for (const pair of targets) for (const target of pair) target.dispose()
      shrink.dispose()
      grow.dispose()
      quad.dispose()
    },
  }
}

/**
 * The shade of a pixel of the full picture, from the small one: that of its
 * neighbours at its own depth, so shade never bleeds over an edge.
 */
const LAY = /* glsl */ `
  float shadeAt(vec2 uv) {
    if (uShade == 0.0) return 1.0;
    float here = textureLod(tDepth, uv, 0.0).r * uRange;
    if (here >= uRange) return 1.0;
    vec2 cell = uv * uShadeSize - 0.5;
    vec2 corner = floor(cell);
    vec2 f = cell - corner;
    float shade = 0.0;
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(float(i & 1), float(i >> 1));
      vec2 at = textureLod(tShade, (corner + o + 0.5) / uShadeSize, 0.0).rg;
      vec2 near = mix(1.0 - f, f, o) + 0.02;
      float apart = abs(at.g - here);
      float weight = near.x * near.y / (0.02 + apart * apart * 40.0);
      shade += at.r * weight;
      total += weight;
    }
    return mix(1.0, shade / total, 0.85);
  }
`

/**
 * Everything that is done pixel by pixel, in one go: corner shade, glow, tone
 * mapping, a gentle grade, darker corners of the window, and a grain too fine
 * to see that keeps soft light from showing bands.
 */
const createGrade = () =>
  new RawShaderMaterial({
    defines: inClay() ? { CLAY: "" } : {},
    uniforms: {
      tDiffuse: { value: null as Texture | null },
      tShade: { value: null as Texture | null },
      tDepth: { value: null as Texture | null },
      tGlow: { value: null as Texture | null },
      uShade: { value: 1 },
      uGlow: { value: 1 },
      uShadeSize: { value: new Vector2(1, 1) },
      uPixel: { value: new Vector2(1, 1) },
      // Depth is from 0 to 1 over the camera's whole range: this makes it tiles.
      uRange: { value: 1 },
      toneMappingExposure: { value: EXPOSURE },
    },
    depthTest: false,
    depthWrite: false,
    glslVersion: GLSL3,
    vertexShader: /* glsl */ `
      precision highp float;
      uniform mat4 modelViewMatrix;
      uniform mat4 projectionMatrix;
      in vec3 position;
      in vec2 uv;
      out vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      #define texture2D texture
      uniform sampler2D tDiffuse;
      uniform sampler2D tShade;
      uniform sampler2D tDepth;
      uniform sampler2D tGlow;
      uniform float uShade;
      uniform float uGlow;
      uniform vec2 uShadeSize;
      uniform float uRange;
      out vec4 result;
      #include <tonemapping_pars_fragment>
      #include <colorspace_pars_fragment>
      in vec2 vUv;
      ${LAY}
      uniform vec2 uPixel;
      // As bright as it will look, more or less: from 0 to 1.
      float seen(vec3 c) {
        float bright = dot(c, vec3(0.299, 0.587, 0.114));
        return sqrt(bright / (1.0 + bright));
      }
      // Smooths the steps of edges: along an edge, the mean of what is there.
      // (FXAA, for far less than drawing every pixel more than once.)
      vec3 smoothAt(vec2 uv) {
        vec3 middle = texture2D(tDiffuse, uv).rgb;
        float m = seen(middle);
        float nw = seen(texture2D(tDiffuse, uv + vec2(-0.5, 0.5) * uPixel).rgb);
        float ne = seen(texture2D(tDiffuse, uv + vec2(0.5, 0.5) * uPixel).rgb);
        float sw = seen(texture2D(tDiffuse, uv + vec2(-0.5, -0.5) * uPixel).rgb);
        float se = seen(texture2D(tDiffuse, uv + vec2(0.5, -0.5) * uPixel).rgb);
        float low = min(m, min(min(nw, ne), min(sw, se)));
        float high = max(m, max(max(nw, ne), max(sw, se)));
        if (high - low < max(0.02, high * 0.06)) return middle;
        vec2 along = vec2(sw + se - nw - ne, nw + sw - ne - se);
        float least = max((nw + ne + sw + se) * 0.03, 0.008);
        along = clamp(along / (min(abs(along.x), abs(along.y)) + least), -6.0, 6.0) * uPixel;
        vec3 near = 0.5 * (texture2D(tDiffuse, uv - along / 6.0).rgb + texture2D(tDiffuse, uv + along / 6.0).rgb);
        vec3 wide = 0.5 * near + 0.25 * (texture2D(tDiffuse, uv - along * 0.5).rgb + texture2D(tDiffuse, uv + along * 0.5).rgb);
        float w = seen(wide);
        return w < low || w > high ? near : wide;
      }
      #ifdef CLAY
        // A lens close to something small: only a band across the middle is sharp.
        vec3 throughLens(vec2 uv) {
          float off = smoothstep(0.27, 0.56, abs(uv.y - 0.5));
          float reach = off * 0.0065 / uPixel.y;
          vec3 sharp = smoothAt(uv) * shadeAt(uv);
          if (reach < 0.5) return sharp;
          vec3 sum = sharp;
          for (int i = 1; i < 24; i++) {
            float turn = float(i) * 2.39996;
            vec2 at = uv + vec2(cos(turn), sin(turn)) * sqrt(float(i) / 24.0) * reach * uPixel;
            sum += textureLod(tDiffuse, at, 0.0).rgb * shadeAt(at);
          }
          return sum / 24.0;
        }
      #endif
      void main() {
        #ifdef CLAY
          vec3 light = throughLens(vUv);
        #else
          vec3 light = smoothAt(vUv) * shadeAt(vUv);
        #endif
        light += texture2D(tGlow, vUv).rgb * uGlow;
        vec3 color = sRGBTransferOETF(vec4(NeutralToneMapping(light), 1.0)).rgb;
        float bright = dot(color, vec3(0.2126, 0.7152, 0.0722));
        // Cool shadows, warm lights, a little more contrast and colour.
        color += mix(vec3(0.004, 0.004, 0.010), vec3(0.016, 0.005, -0.014), smoothstep(0.08, 0.75, bright));
        color = mix(color, color * color * (3.0 - 2.0 * color), 0.2);
        color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 0.96);
        vec2 off = vUv - 0.5;
        color *= 1.0 - 0.4 * smoothstep(0.2, 0.62, dot(off, off));
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        result = vec4(clamp(color + (grain - 0.5) / 255.0, 0.0, 1.0), 1.0);
      }
    `,
  })

export type Finish = Readonly<{
  /** The size of the picture, in the pixels it is drawn with. */
  setSize: (width: number, height: number) => void
  setQuality: (quality: Quality) => void
  /** Draws the scene to the canvas, finished: with a new glow, or the last one. */
  render: (newGlow: boolean) => void
  dispose: () => void
}>

export const createFinish = (
  renderer: WebGLRenderer,
  scene: Scene,
  camera: OrthographicCamera,
): Finish => {
  const drawn = new WebGLRenderTarget(1, 1, {
    ...COLOR,
    depthTexture: new DepthTexture(1, 1),
  })
  const shade = new ShadePass(scene, camera)
  // See-through things aren't in the depth, so they cast no shade.
  shade.setGBuffer(drawn.depthTexture ?? undefined)
  shade.updateGtaoMaterial(SHADE)
  const glow = createGlow()
  const grade = createGrade()
  const { uniforms } = grade
  uniforms.tDiffuse.value = drawn.texture
  uniforms.tShade.value = shade.gtaoMap
  uniforms.tDepth.value = drawn.depthTexture
  uniforms.tGlow.value = glow.texture
  const quad = new FullScreenQuad(grade)
  let withShade = true
  let withGlow = true
  return {
    setSize(width, height) {
      drawn.setSize(width, height)
      const [w, h] = [Math.ceil(width / 3), Math.ceil(height / 3)]
      shade.setSize(w, h)
      uniforms.uShadeSize.value.set(w, h)
      uniforms.uPixel.value.set(1 / width, 1 / height)
      glow.setSize(width, height)
    },
    setQuality(quality) {
      withShade = quality.shade
      withGlow = quality.glow
    },
    render(newGlow) {
      if (inClay()) boilAt(performance.now())
      renderer.setRenderTarget(drawn)
      renderer.clear()
      renderer.render(scene, camera)
      if (withShade) shade.draw(renderer, drawn)
      if (withGlow && newGlow) glow.render(renderer, drawn)
      uniforms.uRange.value = camera.far - camera.near
      // As bright as without a finish
      uniforms.toneMappingExposure.value = renderer.toneMappingExposure
      uniforms.uShade.value = withShade ? 1 : 0
      uniforms.uGlow.value = withGlow ? 1 : 0
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      drawn.depthTexture?.dispose()
      for (const each of [drawn, shade, glow, grade, quad]) each.dispose()
    },
  }
}
