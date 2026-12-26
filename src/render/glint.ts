import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
} from "three"
import type { GameState } from "@/src/sim/state"
import { areaOf } from "./areas"
import { createCamera } from "@/src/shared/render/camera"
import { smooth } from "@/src/shared/render/easing"
import { secondsOf, type Frame } from "./frame"
import { readyMesh } from "@/src/shared/render/readyMesh"
import type { Corner3 } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * A glint on a bed that somebody has just made: a few small stars, one after another,
 * on its brass posts. It is only light, and gone in a moment.
 */

/** In seconds: all of it, one star, and from one to the next. */
export const GLINT = { seconds: 1.1, star: 0.6, apart: 0.25 }

/**
 * On top of which brass posts each is, as shares of the width and the length of the bed,
 * and how high. Against its white linen they would hardly be seen.
 */
const SPOTS: readonly Corner3[] = [
  [0.06, 0.76, 0.96],
  [0.08, 1.06, 0.06],
  [0.94, 0.76, 0.96],
]
/** In tiles: how large they are, and how far before the post. */
const SIZE = 0.36
const NEARER = 0.2
/** How far a star turns in all, in radians. */
const TURNS = 0.5

const TO_CAMERA = createCamera().position.normalize()

/** Four points, bright in the middle and gone at their tips. It faces the camera. */
const starShape = () => {
  const places: number[] = []
  const light: number[] = []
  const corners = Array.from({ length: 8 }, (_, i) => {
    const far = i % 2 === 0 ? (i % 4 === 0 ? 1 : 0.7) : 0.13
    const turn = (i * Math.PI) / 4
    return [far * SIZE * Math.sin(turn), far * SIZE * Math.cos(turn)]
  })
  corners.forEach(([x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length]
    places.push(0, 0, 0, nextX, nextY, 0, x, y, 0)
    light.push(1, 0, 0)
  })
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(places, 3))
    .setAttribute("light", new Float32BufferAttribute(light, 1))
    .applyQuaternion(createCamera().quaternion)
    .translate(...TO_CAMERA.clone().multiplyScalar(NEARER).toArray())
}

const starMaterial = () =>
  new ShaderMaterial({
    uniforms: { uLevel: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float light;
      varying float vLight;
      void main() {
        vLight = light;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLevel;
      varying float vLight;
      void main() {
        vec3 color = vec3(1.0, 0.9, 0.66) * (0.5 * vLight + 2.2 * vLight * vLight);
        gl_FragColor = vec4(color * uLevel, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/** From 0 to 1 and back over a share of its time, slower to go than to come. */
const swell = (share: number) =>
  share < 0.35 ? smooth(share / 0.35) : 1 - smooth((share - 0.35) / 0.65)

/** What all glints are drawn with. */
export const createGlintLook = () => {
  const material = starMaterial()
  return {
    ...{ shape: starShape(), material },
    /** Has them as bright as they are, for the picture that comes. */
    begin() {
      material.uniforms.uLevel.value = 1
    },
    dispose: () => material.dispose(),
  }
}

/** The glints of the beds in a room. They need a bed to be seen before it is made. */
export const createGlintView = (
  { world, config, roomOf }: Stage,
  map: string,
  { shape, material }: ReturnType<typeof createGlintLook>,
) => {
  const beds = world.rooms[map].fixtures
    .filter(({ type }) => type === "bed")
    .map((bed) => {
      const { x, z, width, depth } = areaOf(bed, config)
      const stars = SPOTS.map(([across, up, along]) => {
        const star = readyMesh(shape, material, "glint")
        star.position.set(x + across * width, up, z + along * depth)
        star.renderOrder = 2
        // It is only light: what is behind it is what one sees.
        star.raycast = () => {}
        roomOf(map).group.add(star)
        return star
      })
      return { id: bed.id, stars, madeAt: -Infinity }
    })
  if (beds.length === 0) return undefined
  let last: Readonly<{ state: GameState; maps: readonly string[] }> | undefined

  return (frame: Frame, maps: readonly string[], isCalm: boolean) => {
    const { current } = frame
    const now = secondsOf(frame, config)
    for (const bed of beds) {
      const wasSeen = last?.maps.includes(map) && maps.includes(map)
      const isNew =
        current.fixtures[bed.id].done && !last?.state.fixtures[bed.id].done
      if (wasSeen && isNew) bed.madeAt = current.step / config.stepsPerSecond
      const since = now - bed.madeAt
      bed.stars.forEach((star, index) => {
        const share = isCalm
          ? since / GLINT.seconds
          : (since - index * GLINT.apart) / GLINT.star
        // With reduced motion there is one, which only lights up and fades.
        star.visible = share >= 0 && share < 1 && !(isCalm && index > 0)
        if (!star.visible) return
        const level = swell(share)
        if (isCalm) material.uniforms.uLevel.value = level
        star.scale.setScalar(isCalm ? 1 : Math.max(level, 0.01))
        star.quaternion.setFromAxisAngle(
          TO_CAMERA,
          isCalm ? 0 : TURNS * (share - 0.5),
        )
      })
    }
    last = { state: current, maps }
  }
}
