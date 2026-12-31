import {
  DataTexture,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RedFormat,
  UnsignedByteType,
} from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import type { GroundKind, Piece } from "@/src/outside/town/sim/map/kinds"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import { LAYERS, type Layer } from "./mason"
import { createGroundMaterial, INDOORS, type TownUniforms } from "./material"

/** So many spots a tile has each way, to say what the ground is. */
const FINE = 5

const LOOKS: Readonly<
  Record<GroundKind, Readonly<{ layer: Layer; color: number }>>
> = {
  grass: { layer: "grass", color: 0x4d7340 },
  earth: { layer: "gravel", color: 0x7a6248 },
  cobbles: { layer: "cobbles", color: 0x9089a0 },
  asphalt: { layer: "asphalt", color: 0x5f6274 },
  slabs: { layer: "slabs", color: 0xa79fa6 },
  gravel: { layer: "gravel", color: 0x9c8b74 },
  boards: { layer: "planks", color: 0xa9774a },
  tiles: { layer: "tiles", color: 0xd8cbb6 },
  carpet: { layer: "carpet", color: 0x744650 },
  moss: { layer: "grass", color: 0x34482f },
  water: { layer: "plain", color: 0x1c2c4a },
}
const KINDS = Object.keys(LOOKS) as GroundKind[]

/** What the ground is, as a small picture. */
const areasOf = ({ size, ground, houses }: Plan) => {
  const [width, height] = [size.width * FINE, size.depth * FINE]
  const data = new Uint8Array(width * height)
  const lay = (
    { x, y, width: wide, depth }: Piece,
    is: GroundKind,
    more = 0,
  ) => {
    const [left, right] = [x, x + wide].map((at) => Math.round(at * FINE))
    const [top, low] = [y, y + depth].map((at) => Math.round(at * FINE))
    for (let row = top; row < low; row += 1)
      data.fill(
        KINDS.indexOf(is) + more,
        row * width + left,
        row * width + right,
      )
  }
  for (const { is, ...piece } of ground) lay(piece, is)
  for (const { floor, ...house } of houses)
    if (floor) lay(house, floor, INDOORS)
  const texture = new DataTexture(
    ...([data, width, height, RedFormat, UnsignedByteType] as const),
  )
  texture.magFilter = texture.minFilter = NearestFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

const BEYOND = 40
const HAIR = 0.02

const flat = ({ x, y, width, depth }: Piece, up = 0) =>
  new PlaneGeometry(width, depth)
    .rotateX(-Math.PI / 2)
    .translate(x + width / 2, up, y + depth / 2)

/** Its edges go on, for no picture to show the end of the world. */
const wholeOf = ({ width, depth }: Plan["size"]) =>
  flat({
    ...{ x: -BEYOND / 2, y: -BEYOND / 2 },
    ...{ width: width + BEYOND, depth: depth + BEYOND },
  })
/** Of a town whose places change theirs: one piece for each, and the forest a bit below them. */
const piecesOf = (
  { width, depth }: Plan["size"],
  { blocks, from }: NonNullable<Plan["twists"]>,
) =>
  mergeGeometries([
    // A hair smaller, for no corner to be right on the edge and go with the place next to it
    ...blocks.map(({ x, y, width, depth }) =>
      flat({
        ...{ x: x + HAIR, y: y + HAIR },
        ...{ width: width - 2 * HAIR, depth: depth - 2 * HAIR },
      }),
    ),
    flat({ x: from, y: 0, width: width - from, depth }, -0.01),
  ])

export const createGround = (uniforms: TownUniforms, plan: Plan) => {
  const { size, twists } = plan
  const areas = areasOf(plan)
  const material = createGroundMaterial(
    uniforms,
    areas,
    KINDS.map((kind) => ({
      layer: LAYERS.indexOf(LOOKS[kind].layer),
      color: LOOKS[kind].color,
    })),
  )
  const shape = twists ? piecesOf(size, twists) : wholeOf(size)
  const mesh = new Mesh(shape, material)
  mesh.name = "ground"
  mesh.receiveShadow = true
  mesh.frustumCulled = !twists
  return {
    ...{ mesh, material },
    dispose() {
      for (const each of [areas, material, shape]) each.dispose()
    },
  }
}
