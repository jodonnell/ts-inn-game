import {
  AdditiveBlending,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import type { Drop } from "@/src/outside/town/sim/drops"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import {
  block,
  BRASS,
  join,
  paint,
  polished,
  post,
  type Spot,
} from "@/src/shared/render/shapes"

/*
 * What those with a handgun left where they fell: an open box of rounds, or something small in
 * brown paper. Each lies in a ring of light, larger than it really is, to be seen in passing.
 */

const UNITS = 3200
/** More of it than is ever left lying about. */
export const MOST_DROPS = 40
const UP = new Vector3(0, 1, 0)

const roundsShape = () =>
  join([
    block(
      { x: -0.17, z: -0.12, width: 0.34, depth: 0.24 },
      ...([0, 0.13, 0xff5a3c] as const),
    ),
    block(
      { x: -0.175, z: -0.05, width: 0.35, depth: 0.1 },
      ...([0.03, 0.06, 0xf3e6c4, 0] as const),
    ),
    ...[-0.11, -0.037, 0.037, 0.11].flatMap((x) =>
      [-0.06, 0.02].map((z) =>
        polished(post({ x, z }, 0.028, 0.02, 0.1, 0.12, BRASS)),
      ),
    ),
    // One has rolled out of it.
    polished(
      post({ x: 0, z: 0 }, 0.028, 0.02, 0, 0.14, BRASS)
        .rotateZ(Math.PI / 2)
        .translate(0.32, 0.03, 0.13),
    ),
  ])

const parcelShape = () =>
  join([
    block(
      { x: -0.16, z: -0.12, width: 0.32, depth: 0.24 },
      ...([0, 0.16, 0xf0bb7c] as const),
    ),
    block(
      { x: -0.02, z: -0.125, width: 0.04, depth: 0.25 },
      ...([0, 0.166, 0xf4ead2, 0] as const),
    ),
    block(
      { x: -0.165, z: -0.02, width: 0.33, depth: 0.04 },
      ...([0, 0.167, 0xf4ead2, 0] as const),
    ),
  ])

export const createDrops = (material: Material) => {
  const group = new Group()
  const glow = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    vertexColors: true,
  })
  glow.color.setRGB(0.62, 0.4, 0.1)
  const shapes = {
    rounds: roundsShape(),
    parcel: parcelShape(),
    light: join([
      paint(new RingGeometry(0.38, 0.48, 28).rotateX(-Math.PI / 2), 0xffffff),
      // A little of a beam, to be seen over what stands before it
      paint(
        new CylinderGeometry(0.05, 0.24, 1.5, 16, 1, true).translate(
          0,
          0.75,
          0,
        ),
        0x6a6a6a,
      ),
    ]),
  }
  const meshOf = (shape: BufferGeometry, by: Material, name: string) => {
    const mesh = new InstancedMesh(shape, by, MOST_DROPS)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    group.add(makeReady(mesh, name, by === glow ? {} : SHADED))
    return mesh
  }
  const meshes = {
    rounds: meshOf(shapes.rounds, material, "rounds"),
    parcel: meshOf(shapes.parcel, material, "parcel"),
    light: meshOf(shapes.light, glow, "light"),
  }
  const all = Object.values(meshes)
  const matrix = new Matrix4()
  const place = new Vector3()
  const turn = new Quaternion()
  const size = new Vector3()

  return {
    group,
    show(
      drops: Readonly<Record<string, Drop>> | undefined,
      /** What the picture is of: those furthest from there are left out if there are too many. */
      middle: Spot,
      now: number,
    ) {
      for (const mesh of all) mesh.count = 0
      if (drops) {
        const far = ({ x, y }: Drop) =>
          Math.hypot(x / UNITS - middle.x, y / UNITS - middle.z)
        const nearest = Object.values(drops)
          .toSorted((one, other) => far(one) - far(other))
          .slice(0, MOST_DROPS)
        for (const { x, y, what } of nearest) {
          const put = (mesh: InstancedMesh, up: number, scale: number) => {
            place.set(x / UNITS, up, y / UNITS)
            matrix.compose(place, turn, size.setScalar(scale))
            mesh.setMatrixAt(mesh.count, matrix)
            mesh.count += 1
          }
          // No two lie the same way.
          turn.setFromAxisAngle(UP, ((x + y) % 628) / 100)
          const isRounds =
            what === "cartridges" || what === "shells" || what === "nails"
          put(isRounds ? meshes.rounds : meshes.parcel, 0.01, 1.6)
          put(meshes.light, 0.05, 1 + 0.14 * Math.sin(now * 0.2 + x))
        }
      }
      for (const mesh of all) {
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = mesh.count > 0
      }
    },
    showEverything() {
      matrix.makeScale(0, 0, 0)
      for (const mesh of all) {
        mesh.setMatrixAt(0, matrix)
        mesh.count = 1
        mesh.visible = true
      }
    },
    dispose() {
      for (const each of [...all, ...Object.values(shapes), glow])
        each.dispose()
    },
  }
}
