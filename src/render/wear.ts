import { Color, type BufferGeometry } from "three"

/*
 * What the years do to things: the same shapes, in what is left of their colours.
 */

/** Dust, and what the sun leaves of any colour. */
const BLEACHED = new Color(0xa89a80)

/** Cloth that has hung in the sun, with this share of its colour gone. */
export const faded = (shape: BufferGeometry, share = 0.3) => {
  const colors = shape.getAttribute("color")
  const color = new Color()
  for (let i = 0; i < colors.count; i += 1) {
    color.fromBufferAttribute(colors, i).lerp(BLEACHED, share)
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  return shape
}
