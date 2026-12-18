import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  SphereGeometry,
  type BufferGeometry,
} from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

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
  return shape
    .deleteAttribute("uv")
    .setAttribute("color", new BufferAttribute(colors, 3))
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
