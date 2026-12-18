import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ACROSS, PATTERNS, type Pattern } from "./patterns"

/*
 * Simple coloured shapes, put together into one for each thing that is drawn.
 * The colour is in the shape, so everything shares one material. Sizes are in
 * tiles, and colours are written as 0xrrggbb.
 */

/** A spot on the floor: x goes east and z south. */
type Spot = Readonly<{ x: number; z: number }>

/** What a block covers of the floor, from its north-west corner. */
export type Area = Spot & Readonly<{ width: number; depth: number }>

/** How round the edges of blocks are, unless they are too thin for it. */
const EDGE = 0.04

/** Every corner of the shape gets this colour. Uses the geometry up. */
export const paint = (geometry: BufferGeometry, color: number) => {
  // Only shapes without shared corners can all be joined to each other.
  const shape = geometry.index ? geometry.toNonIndexed() : geometry
  if (shape !== geometry) geometry.dispose()
  const { count } = shape.getAttribute("position")
  const colors = new Float32Array(count * 3)
  const { r, g, b } = new Color(color)
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3)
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
  const corners = [new Vector3(), new Vector3(), new Vector3()]
  const facing = new Vector3()
  for (let i = 0; i < places.count; i += 3) {
    corners.forEach((corner, by) => corner.fromBufferAttribute(places, i + by))
    const [a, b, c] = corners
    facing.copy(c).sub(b).cross(a.clone().sub(b))
    const isFlat =
      Math.abs(facing.y) > Math.max(Math.abs(facing.x), Math.abs(facing.z))
    corners.forEach(({ x, y, z }, by) => {
      const [u, v] = isFlat ? [x, z] : [x - z, y]
      surface.setXYZW(
        i + by,
        (turned ? v : u) / across,
        ((turned ? u : v) / across) * 2,
        layer,
        gloss,
      )
    })
  }
  return shape
}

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
    round > 0
      ? new RoundedBoxGeometry(width, height, depth, 2, round)
      : new BoxGeometry(width, height, depth)
  return paint(
    geometry.translate(x + width / 2, bottom + height / 2, z + depth / 2),
    color,
  )
}

/**
 * A panel on a wall that faces this way: its edges slope up to its front, which
 * is so much smaller on every side. The lower one is steeper if need be, to stay
 * out of sight: from above it is too thin to be drawn as more than dots.
 */
export const raised = (
  { x, z, width, depth }: Area,
  bottom: number,
  height: number,
  color: number,
  facing: "south" | "east",
  slope: number,
) => {
  const geometry = new BoxGeometry(width, height, depth).toNonIndexed()
  const places = geometry.getAttribute("position")
  const lower = Math.min(slope, 0.6 * (facing === "south" ? depth : width))
  for (let i = 0; i < places.count; i += 1) {
    const [right, up, out] = [places.getX(i), places.getY(i), places.getZ(i)]
    if ((facing === "south" ? out : right) < 0) continue
    places.setY(i, up > 0 ? up - slope : up + lower)
    if (facing === "south") places.setX(i, right - Math.sign(right) * slope)
    else places.setZ(i, out - Math.sign(out) * slope)
  }
  geometry.computeVertexNormals()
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
    new CylinderGeometry(topRadius, radius, height, 24).translate(
      x,
      bottom + height / 2,
      z,
    ),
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
    new SphereGeometry(radius, 20, 14)
      .scale(1, squash, 1)
      .translate(x, middle, z),
    color,
  )

/** One shape with all of these in it. Uses them up. */
export const join = (shapes: readonly BufferGeometry[]): BufferGeometry => {
  const joined = mergeGeometries([...shapes])
  for (const shape of shapes) shape.dispose()
  return joined
}
