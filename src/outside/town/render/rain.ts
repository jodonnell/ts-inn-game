import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  Vector4,
} from "three"
import { replaceIn } from "@/src/shared/render/shaders"
import { mess } from "./building"
import type { TownUniforms } from "./material"

/* Rain that falls wherever one looks: thin streaks, which all move in the shader. */

const MANY = 520
/** Over so many tiles, and from so high. */
const WIDE = 26
const HIGH = 9
/** A roof over nothing */
const NO_ROOF = [1, 1, 0, 0] as const

export type Roof = Readonly<{
  x: number
  z: number
  width: number
  depth: number
}>

export const createRain = ({ uTime, uSky }: TownUniforms) => {
  const places: number[] = []
  const falls: number[] = []
  const corners: number[] = []
  for (let i = 0; i < MANY; i += 1) {
    const [x, y, z] = [
      mess(i) * WIDE,
      mess(i + 0.3) * HIGH,
      mess(i + 0.7) * WIDE,
    ]
    const long = 0.5 + mess(i + 0.9) * 0.5
    for (const [side, up] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      places.push(x, y, z)
      falls.push(side * 0.013, up * long, 11 + mess(i + 0.5) * 5)
    }
    const first = i * 4
    corners.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const shape = new BufferGeometry()
  shape.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(places), 3),
  )
  shape.setAttribute("falls", new BufferAttribute(new Float32Array(falls), 3))
  shape.setIndex(corners)
  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
  })
  const uMiddle = { value: new Vector3() }
  const uRain = { value: 0 }
  /** The house that one is in, from its north-west corner to the other. */
  const uRoof = { value: new Vector4(...NO_ROOF) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime, uSky, uMiddle, uRain, uRoof })
    shader.vertexShader = replaceIn(
      `attribute vec3 falls; uniform float uTime; uniform vec3 uMiddle; uniform vec4 uRoof; varying float vUp;\n${shader.vertexShader}`,
      "#include <begin_vertex>",
      /* glsl */ `
      vec3 transformed = position;
      transformed.y = mod( position.y - uTime * falls.z, ${HIGH}.0 );
      vec2 corner = uMiddle.xz + 4.0 - ${WIDE / 2}.0;
      transformed.xz = corner + mod( position.xz - corner, ${WIDE}.0 );
      vUp = falls.y;
      if ( all( greaterThan( transformed.xz, uRoof.xy ) ) && all( lessThan( transformed.xz, uRoof.zw ) ) )
        transformed.y -= 100.0;
      transformed += vec3( falls.x - falls.y * 0.1, falls.y, - falls.x - falls.y * 0.05 );`,
    )
    shader.fragmentShader = replaceIn(
      `uniform float uRain; uniform vec3 uSky; varying float vUp;\n${shader.fragmentShader}`,
      "#include <color_fragment>",
      "$&\ndiffuseColor = vec4( uSky * 1.6 + 0.12, 0.55 * uRain * ( 1.0 - vUp * 0.7 ) );",
    )
  }
  material.customProgramCacheKey = () => "town rain"
  const mesh = new Mesh(shape, material)
  mesh.name = "rain"
  mesh.frustumCulled = false
  return {
    mesh,
    show(
      { x, z }: Readonly<{ x: number; z: number }>,
      rain: number,
      /** In tiles. None falls in there. */
      roof: Roof | null = null,
    ) {
      mesh.visible = rain > 0.02
      uMiddle.value.set(x, 0, z)
      uRain.value = rain
      if (roof)
        uRoof.value.set(
          ...([roof.x, roof.z] as const),
          ...([roof.x + roof.width, roof.z + roof.depth] as const),
        )
      else uRoof.value.set(...NO_ROOF)
    },
    dispose() {
      shape.dispose()
      material.dispose()
    },
  }
}
