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
import { LAYERS, type Layer, type Mason } from "./mason"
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

/** What is painted on the streets, and set into them: all as flat as paper. */
export const paintStreets = (m: Mason) => {
  const flat = (
    x: number,
    z: number,
    width: number,
    depth: number,
    color: number,
    layer: Layer = "asphalt",
  ) =>
    m.with({ layer }, () =>
      m.lying([x + width / 2, 0.012, z + depth / 2], [width, depth], color),
    )
  const line = 0xb9b7a8
  for (let x = 14; x < 122; x += 3) flat(x, 27.1, 1.4, 0.14, line)
  for (let z = 32; z < 62; z += 3) flat(51.9, z, 0.14, 1.4, line)
  for (let z = 32; z < 77; z += 3) flat(107.9, z, 0.14, 1.4, line)
  // Zebra crossings: at the square, the fair and the hotel
  for (let i = 0; i < 6; i += 1) {
    flat(49.8 + i * 0.85, 59.4, 0.5, 2, 0xd8d4c4)
    flat(97.2 + i * 0.6, 24.6, 0.35, 5.2, 0xd8d4c4)
    flat(26 + i * 0.6, 24.6, 0.35, 5.2, 0xd8d4c4)
  }
  // Places to park, and those at the pumps
  for (let x = 79; x <= 91; x += 3.1) flat(x, 32.2, 0.1, 4.4, line)
  for (let x = 79.6; x <= 91; x += 3.1) flat(x, 39.4, 0.1, 4.4, line)
  // Kerbs
  const kerb = (x: number, z: number, width: number, depth: number) =>
    m.with({ layer: "slabs", gloss: 0.4 }, () =>
      m.box([x + width / 2, 0, z + depth / 2], [width, 0.07, depth], 0xbdb6bc, {
        soft: 0.03,
      }),
    )
  for (const [from, to] of [
    [18, 48],
    [56, 104],
    [111, 124],
  ])
    kerb(from, 29.9, to - from, 0.16)
  kerb(12, 24.3, 112, 0.16)
  for (const x of [49.3, 54.5]) kerb(x, 31, 0.16, 31)
  for (const x of [105.3, 110.5]) kerb(x, 32, 0.16, 45)
  kerb(64, 79.3, 40, 0.16)
  // A hopscotch in the playground, and chalk that somebody hasn't finished
  for (let i = 0; i < 7; i += 1)
    for (const by of i % 3 === 1 ? [-0.3, 0.3] : [0]) {
      const [x, z] = [24.6 + by, 57 - i * 0.62]
      flat(x, z, 0.52, 0.52, [0xe9b0b8, 0xe8d692, 0xa9cbe0][i % 3])
      flat(x + 0.06, z + 0.06, 0.4, 0.4, 0x5b5d6e)
    }
  // Lids of drains
  for (const [x, z] of [
    ...[
      [52, 46],
      [58, 28],
      [84, 81.6],
      [72, 48.8],
      [107.6, 66],
      [45, 80],
    ],
    ...[
      [60, 70],
      [90, 27],
      [15, 55],
      [73, 64.4],
    ],
  ]) {
    m.lathe(
      [x, 0.012, z],
      [
        [0.42, 0],
        [0, 0.001],
      ],
      0x3f4250,
      14,
    )
    m.lathe(
      [x, 0.016, z],
      [
        [0.32, 0],
        [0, 0.001],
      ],
      0x565a6b,
      14,
    )
  }
}
