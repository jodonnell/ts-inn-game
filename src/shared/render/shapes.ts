import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ACROSS, PATTERNS, type Pattern } from "./patterns"

/*
 * Simple coloured shapes, put together into one for each thing that is drawn.
 * The colour is in the shape, so everything shares one material. Sizes are in
 * tiles, and colours are written as 0xrrggbb.
 */

/** A spot on the floor: x goes east and z south. */
export type Spot = Readonly<{ x: number; z: number }>

/** What a block covers of the floor, from its north-west corner. */
export type Area = Spot & Readonly<{ width: number; depth: number }>

/** How round the edges of blocks are, unless they are too thin for it. */
const EDGE = 0.04
/**
 * Edges rounder than this get two bends and not one, and ones that are less
 * round than a pixel none. All these triangles are drawn again for shadows.
 */
const BENDS = { two: 0.06, none: 0.012 }
/** Round things no wider than this look round with fewer sides. */
const SMALL = 0.07

/** Every corner of the shape gets this colour. Uses the geometry up. */
export const paint = (geometry: BufferGeometry, color: number) => {
  // Only shapes without shared corners can all be joined to each other.
  const shape = geometry.index ? geometry.toNonIndexed() : geometry
  if (shape !== geometry) geometry.dispose()
  const { count } = shape.getAttribute("position")
  const colors = new Float32Array(count * 3)
  const { r, g, b } = new Color(color)
  for (let i = 0; i < count * 3; i += 3) {
    colors[i] = r
    colors[i + 1] = g
    colors[i + 2] = b
  }
  return (
    shape
      .deleteAttribute("uv")
      .setAttribute("color", new BufferAttribute(colors, 3))
      // See `cover`: the plain pattern, with no gloss
      .setAttribute(
        "surface",
        new BufferAttribute(new Float32Array(count * 4), 4),
      )
  )
}

/** A colour, with this share of it, from 0 to 1, of another. */
export const mixed = (color: number, other: number, share: number) =>
  new Color(color).lerp(new Color(other), share).getHex()

/** How much polished brass shines. */
export const POLISHED = 4

/**
 * Covers the shape, where it stands, with a pattern at its true size. `gloss`
 * is how much it shines: 0 is matt, and 1 is glazed or varnished. On walls the pattern goes on round inner
 * corners between whole tiles, and `turned` has what runs along them run up.
 *
 * For each corner, it has where that is on the pattern (from 0 to 1 over the
 * whole), which pattern it is, and its gloss.
 */
export const cover = (
  shape: BufferGeometry,
  pattern: Pattern,
  gloss: number,
  turned = false,
) => {
  const places = shape.getAttribute("position")
  const surface = shape.getAttribute("surface")
  const across = ACROSS[pattern]
  const layer = PATTERNS.indexOf(pattern)
  // Made once, as there are many corners
  const corners = [new Vector3(), new Vector3(), new Vector3()]
  const [a, b, c] = corners
  const facing = new Vector3()
  const side = new Vector3()
  for (let i = 0; i < places.count; i += 3) {
    for (let by = 0; by < 3; by += 1)
      corners[by].fromBufferAttribute(places, i + by)
    facing.copy(c).sub(b).cross(side.copy(a).sub(b))
    const isFlat =
      Math.abs(facing.y) > Math.max(Math.abs(facing.x), Math.abs(facing.z))
    for (let by = 0; by < 3; by += 1) {
      const { x, y, z } = corners[by]
      const u = isFlat ? x : x - z
      const v = isFlat ? z : y
      surface.setXYZW(
        i + by,
        (turned ? v : u) / across,
        ((turned ? u : v) / across) * 2,
        layer,
        gloss,
      )
    }
  }
  return shape
}

/** A box around the middle of everything, with smooth edges of this radius. */
const roundedBox = (
  width: number,
  height: number,
  depth: number,
  radius: number,
) => {
  const steps = radius > BENDS.two ? 5 : 3
  const geometry = new BoxGeometry(1, 1, 1, steps, steps, steps)
  const places = geometry.getAttribute("position")
  const normals = geometry.getAttribute("normal")
  const inner = new Vector3(width, height, depth)
    .divideScalar(2)
    .subScalar(radius)
  const [at, side, out] = [new Vector3(), new Vector3(), new Vector3()]
  for (let i = 0; i < places.count; i += 1) {
    at.fromBufferAttribute(places, i)
    side.set(Math.sign(at.x), Math.sign(at.y), Math.sign(at.z))
    out
      .copy(at)
      .addScaledVector(side, -0.5 / steps)
      .normalize()
    normals.setXYZ(i, out.x, out.y, out.z)
    at.copy(inner).multiply(side).addScaledVector(out, radius)
    places.setXYZ(i, at.x, at.y, at.z)
  }
  return geometry
}

/** The colour of brass on furniture. Give it a shine with `polished`. */
export const BRASS = 0xeab94e

/** Of iron that is nearly black. */
export const IRON = 0x2b2f35

/** Wood under varnish. Its grain runs up if it is `turned`. */
export const varnished = (shape: BufferGeometry, turned = false) =>
  cover(shape, "wood", 0.6, turned)
export const polished = (shape: BufferGeometry) =>
  cover(shape, "plain", POLISHED)
/** China, porcelain and enamel. */
export const glazed = (shape: BufferGeometry) => cover(shape, "plain", 1)

/** A block with its bottom at this height, and sharp edges if `edge` is 0. */
export const block = (
  { x, z, width, depth }: Area,
  bottom: number,
  height: number,
  color: number,
  edge = EDGE,
) => {
  const round = Math.min(edge, width / 2, height / 2, depth / 2)
  const geometry =
    round >= BENDS.none
      ? roundedBox(width, height, depth, round)
      : new BoxGeometry(width, height, depth)
  return paint(
    geometry.translate(x + width / 2, bottom + height / 2, z + depth / 2),
    color,
  )
}

/** A round post, as wide at its bottom and its top as these radiuses say. */
export const post = (
  { x, z }: Spot,
  radius: number,
  topRadius: number,
  bottom: number,
  height: number,
  color: number,
) =>
  paint(
    new CylinderGeometry(
      topRadius,
      radius,
      height,
      Math.max(radius, topRadius) > SMALL ? 24 : 10,
    ).translate(x, bottom + height / 2, z),
    color,
  )

/** A ball with its middle at this height, flattened if `squash` is below 1. */
export const ball = (
  { x, z }: Spot,
  middle: number,
  radius: number,
  color: number,
  squash = 1,
) =>
  paint(
    new SphereGeometry(radius, ...(radius > SMALL ? [20, 12] : [12, 8]))
      .scale(1, squash, 1)
      .translate(x, middle, z),
    color,
  )

/** A point on an outline: to the right, and up (or south, if it lies down). */
export type Corner = readonly [number, number]
/** East, up and south. */
export type Corner3 = readonly [number, number, number]

/** Something turned on a lathe: how wide it is at each height, from its foot. */
export const spindle = (
  { x, z }: Spot,
  profile: readonly Corner[],
  color: number,
  sides = 12,
) =>
  paint(
    new LatheGeometry(
      profile.map(([radius, height]) => new Vector2(radius, height)),
      sides,
    ).translate(x, 0, z),
    color,
  )

/**
 * Cloth, leaves and anything else soft: a sheet through the points that `at`
 * gives for `u` and `v` from 0 to 1. Only the side is drawn from which u goes
 * to the right and v goes up. Its patches can each have their own colour.
 */
export const surface = (
  columns: number,
  rows: number,
  at: (u: number, v: number) => Corner3,
  color: number | ((u: number, v: number) => number),
) => {
  const places: number[] = []
  const corners: number[] = []
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      places.push(...at(column / columns, row / rows))
      if (row === rows || column === columns) continue
      const here = row * (columns + 1) + column
      const above = here + columns + 1
      corners.push(here, here + 1, above, here + 1, above + 1, above)
    }
  }
  const geometry = new BufferGeometry()
    .setIndex(corners)
    .setAttribute("position", new BufferAttribute(new Float32Array(places), 3))
    // Only for `paint`, which takes it off every shape
    .setAttribute(
      "uv",
      new BufferAttribute(new Float32Array((places.length / 3) * 2), 2),
    )
  geometry.computeVertexNormals()
  if (typeof color === "number") return paint(geometry, color)
  const shape = paint(geometry, 0)
  const colors = shape.getAttribute("color")
  const corner = new Color()
  for (let i = 0; i < colors.count; i += 1) {
    // Each patch is two triangles.
    const patch = Math.floor(i / 6)
    const [column, row] = [patch % columns, Math.floor(patch / columns)]
    corner.set(color((column + 0.5) / columns, (row + 0.5) / rows))
    colors.setXYZ(i, corner.r, corner.g, corner.b)
  }
  return shape
}

/** The shape with its other side too. Uses it up. */
export const bothSides = (shape: BufferGeometry) => {
  const back = shape.clone()
  for (const attribute of Object.values(back.attributes)) {
    const turn = attribute === back.getAttribute("normal") ? -1 : 1
    const { itemSize: size } = attribute
    const from = attribute.array.slice()
    for (let i = 0; i < from.length; i += 1) {
      const corner = Math.floor(i / size)
      // The second corner of each triangle changes places with the third.
      const other = corner + [0, 1, -1][corner % 3]
      attribute.array[i] = turn * from[other * size + (i % size)]
    }
  }
  return join([shape, back])
}

const outlineOf = (corners: readonly Corner[]) =>
  new Shape(corners.map(([x, y]) => new Vector2(x, y)))

/** Something with this outline that lies at this height, as thin as paper. */
export const flat = (
  corners: readonly Corner[],
  height: number,
  color: number,
) =>
  paint(
    new ShapeGeometry(outlineOf(corners.map(([x, z]) => [x, -z])))
      .rotateX(-Math.PI / 2)
      .translate(0, height, 0),
    color,
  )

/** A round rod that bends through these points. */
export const rod = (
  through: readonly Corner3[],
  radius: number,
  color: number,
  steps = 4 * (through.length - 1),
) =>
  paint(
    new TubeGeometry(
      new CatmullRomCurve3(through.map((point) => new Vector3(...point))),
      steps,
      radius,
      radius > 0.03 ? 10 : 6,
    ),
    color,
  )

/** One shape with all of these in it. Uses them up. */
export const join = (shapes: readonly BufferGeometry[]): BufferGeometry => {
  const joined = mergeGeometries([...shapes])
  for (const shape of shapes) shape.dispose()
  return joined
}
