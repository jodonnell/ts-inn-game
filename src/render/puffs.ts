import {
  Color,
  Float32BufferAttribute,
  PlaneGeometry,
  ShaderMaterial,
  type Mesh,
} from "three"
import { randomFrom } from "@/src/shared/sim/random"
import { createCamera } from "@/src/shared/render/camera"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { join } from "@/src/shared/render/shapes"

/*
 * Soft puffs that rise from something small, one after another, all in one mesh: the steam
 * of a hot meal, and the smoke of what burns. The thicker they are, the higher they get.
 */

type Rising = Readonly<{
  count: number
  /** How wide one gets, how far up, and how far apart they begin, in tiles. */
  size: number
  rises: number
  apart: number
  /** How long one takes for that, in seconds. */
  seconds: number
}>

/** How thick they are, from 0 to 1, of which color, and how long they have been rising. */
export type Puffing = Readonly<{
  thick: number
  color: Color
  seconds: number
}>

const createMaterial = ({ rises, seconds }: Rising) =>
  new ShaderMaterial({
    uniforms: {
      ...{ uThick: { value: 0 }, uColor: { value: new Color() } },
      ...{ uGone: { value: 0 }, uRises: { value: rises } },
      uEach: { value: 1 / seconds },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 middle;
      attribute float phase;
      uniform float uThick;
      uniform float uGone;
      uniform float uRises;
      uniform float uEach;
      varying vec2 vUv;
      varying float vPhase;
      varying float vShare;
      void main() {
        vUv = uv;
        vPhase = phase * 6.2832;
        float gone = fract(phase + uGone * uEach);
        vec3 at = middle;
        at.y += gone * uRises * (0.55 + 0.45 * uThick);
        at.x += 0.1 * gone * sin(vPhase * 3.0 + gone * 5.0);
        float size = 0.4 + 0.6 * gone;
        vShare = uThick * smoothstep(0.0, 0.18, gone) * (1.0 - gone * gone);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + position * size, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vPhase;
      varying float vShare;
      void main() {
        vec2 from = (vUv - 0.5) * 2.0;
        float wisps = 0.16 * sin(from.x * 4.0 + vPhase) * sin(from.y * 3.5 - vPhase * 1.7);
        float soft = smoothstep(1.0, 0.15, length(from) + wisps);
        gl_FragColor = vec4(uColor, soft * vShare);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/** They rise from where the mesh is. Its shape is freed with all others of the scene. */
export const createPuffs = (
  name: string,
  rising: Rising,
): Readonly<{
  mesh: Mesh
  show: (puffing: Puffing | null) => void
  dispose: () => void
}> => {
  const { quaternion } = createCamera()
  const random = randomFrom(11)
  const { count, size, apart } = rising
  const shape = join(
    Array.from({ length: count }, (_, i) => {
      const quad = new PlaneGeometry(size, size).applyQuaternion(quaternion)
      const corners = quad.getAttribute("position").count
      const middle = [
        apart * (random() - 0.5),
        0,
        0.6 * apart * (random() - 0.5),
      ]
      const each = (values: readonly number[]) =>
        new Float32BufferAttribute(
          Array.from({ length: corners }, () => values).flat(),
          values.length,
        )
      return quad
        .setAttribute("middle", each(middle))
        .setAttribute("phase", each([(i + 0.4 * random()) / count]))
    }),
  )
  const material = createMaterial(rising)
  const mesh = readyMesh(shape, material, name)
  // They are only in the air: what is behind them is what one sees.
  mesh.raycast = () => {}
  mesh.renderOrder = 2
  mesh.visible = false
  return {
    mesh,
    show(puffing) {
      mesh.visible = puffing !== null && puffing.thick > 0
      if (!puffing) return
      material.uniforms.uThick.value = puffing.thick
      material.uniforms.uColor.value.copy(puffing.color)
      material.uniforms.uGone.value = puffing.seconds
    },
    dispose: () => material.dispose(),
  }
}
