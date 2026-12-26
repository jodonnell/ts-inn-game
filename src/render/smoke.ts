import {
  Color,
  Float32BufferAttribute,
  Group,
  PlaneGeometry,
  ShaderMaterial,
  type BufferGeometry,
} from "three"
import type { Config } from "@/src/sim/config"
import { isFireLow } from "@/src/sim/fire"
import { randomFrom } from "@/src/shared/sim/random"
import { isFlueBlocked, smokingStove } from "@/src/sim/smoke"
import { roomAt } from "@/src/sim/world"
import { areaOf } from "./areas"
import { createCamera } from "@/src/shared/render/camera"
import { secondsOf, type Frame } from "./frame"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { join, type Area } from "@/src/shared/render/shapes"
import type { SpacePoint } from "@/src/shared/render/space"
import { stoveDoorOf } from "./stove"
import type { Here } from "./stage"

/*
 * The smoke that a blocked chimney fills the lobby with: soft puffs towards the camera, all
 * in one mesh, which drift about, and some that well up from the stove for as long as it
 * smokes. See src/sim/smoke.ts.
 */

/** How many hang in the room, how wide they are in tiles, and between which heights. */
const HANGING = { count: 40, size: 6, low: 0.5, high: 1.9 }
/** The same for those that come out of the stove, and how far up they get. */
const WELLING = { count: 9, size: 2.1, from: 0.6, rises: 1.7 }
/** How far the middle of a puff stays from the walls, in tiles, so that it ends about there. */
const CLEAR = 1.3
const COLOR = 0x8d857c

type Puff = Readonly<{
  at: SpacePoint
  size: number
  phase: number
  up: number
}>

/** Where each of them is, scattered evenly over the room and above the stove. */
const puffsIn = (floor: Area, door: Readonly<{ x: number; z: number }>) => {
  const random = randomFrom(7)
  const between = (from: number, to: number) => from + (to - from) * random()
  const columns = Math.ceil(
    Math.sqrt((HANGING.count * floor.width) / floor.depth),
  )
  const rows = Math.ceil(HANGING.count / columns)
  const [wide, deep] = [floor.width - 2 * CLEAR, floor.depth - 2 * CLEAR]
  const hanging = Array.from({ length: columns * rows }, (_, i): Puff => {
    const across = ((i % columns) + between(0.1, 0.9)) / columns
    const along = (Math.floor(i / columns) + between(0.1, 0.9)) / rows
    return {
      at: {
        x: floor.x + CLEAR + across * wide,
        y: between(HANGING.low, HANGING.high),
        z: floor.z + CLEAR + along * deep,
      },
      ...{ size: HANGING.size * between(0.8, 1.2), phase: random(), up: 0 },
    }
  })
  const welling = Array.from({ length: WELLING.count }, (_, i): Puff => ({
    at: { ...door, x: door.x + between(-0.15, 0.15), y: WELLING.from },
    ...{ size: WELLING.size, phase: i / WELLING.count, up: WELLING.rises },
  }))
  return [...hanging, ...welling]
}

/** All puffs in one shape, with the middle of each for them to grow and move about. */
const shapeOf = (puffs: readonly Puff[]): BufferGeometry => {
  const { quaternion } = createCamera()
  return join(
    puffs.map(({ at, size, phase, up }) => {
      const quad = new PlaneGeometry(size, size).applyQuaternion(quaternion)
      const { count } = quad.getAttribute("position")
      const each = (values: readonly number[]) =>
        new Float32BufferAttribute(
          Array.from({ length: count }, () => values).flat(),
          values.length,
        )
      return quad
        .setAttribute("middle", each([at.x, at.y, at.z]))
        .setAttribute("puff", each([phase, up]))
    }),
  )
}

const createMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      ...{ uThick: { value: 0 }, uWells: { value: 0 } },
      ...{ uDrifts: { value: 0 }, uColor: { value: new Color(COLOR) } },
    },
    transparent: true,
    depthWrite: false,
    // It would end at a hard line where it goes through furniture.
    depthTest: false,
    vertexShader: /* glsl */ `
      attribute vec3 middle;
      // When in its course it starts, and how far up that leads
      attribute vec2 puff;
      uniform float uDrifts;
      uniform float uThick;
      uniform float uWells;
      varying vec2 vUv;
      varying float vPhase;
      varying float vShare;
      // Of what has just come out of the stove
      varying float vDark;
      void main() {
        vUv = uv;
        vPhase = puff.x * 6.2832;
        vec3 at = middle;
        float size = 1.0;
        vDark = 0.0;
        if (puff.y > 0.0) {
          float gone = fract(puff.x + uDrifts * 0.16);
          at.y += gone * puff.y;
          at.x += 0.25 * gone * sin(vPhase * 3.0);
          size = 0.35 + 0.9 * gone;
          vDark = 0.45;
          vShare = 0.95 * uWells * smoothstep(0.0, 0.15, gone) * (1.0 - gone);
        } else {
          at.x += 0.7 * sin(uDrifts * 0.13 + vPhase);
          at.z += 0.5 * cos(uDrifts * 0.11 + vPhase * 2.0);
          vShare = 0.19 * uThick;
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + position * size, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uDrifts;
      varying vec2 vUv;
      varying float vPhase;
      varying float vShare;
      varying float vDark;
      void main() {
        vec2 from = (vUv - 0.5) * 2.0;
        float wisps = 0.12 * sin(from.x * 5.0 + vPhase + uDrifts * 0.3) *
                      sin(from.y * 4.0 - vPhase * 1.7);
        float soft = smoothstep(1.0, 0.1, length(from) + wisps);
        gl_FragColor = vec4(uColor * (0.92 + wisps) * (1.0 - vDark), soft * vShare);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

export const createSmokeView = (here: Here, config: Config) => {
  const group = new Group()
  group.visible = false
  const stove = smokingStove(here.world)
  const material = createMaterial()
  const lobby = roomAt(here.world, here.world.desk)
  const shape =
    stove &&
    shapeOf(
      puffsIn(
        areaOf(here.world.rooms[lobby].floors[0], config),
        stoveDoorOf(areaOf(stove, config)),
      ),
    )
  if (shape) {
    const mesh = readyMesh(shape, material, "smoke")
    // It is only in the air: what is behind it is what one sees.
    mesh.raycast = () => {}
    mesh.renderOrder = 2
    group.add(mesh)
  }
  return {
    group,
    /** With reduced motion it only gets thicker and thinner. */
    show(frame: Frame, shown: readonly string[], isCalm: boolean) {
      const { current } = frame
      const { smoke } = current
      group.visible = smoke !== null && shown.includes(lobby)
      if (!smoke) return
      const wells = isFlueBlocked(current) && !isFireLow(current, config)
      const { uThick, uWells, uDrifts } = material.uniforms
      uThick.value = smoke.thick / config.smoke.most
      uWells.value = wells ? 1 : 0
      uDrifts.value = isCalm ? 0 : secondsOf(frame, config)
    },
    /** Its shape is freed with all others of the scene. */
    dispose: () => material.dispose(),
  }
}
