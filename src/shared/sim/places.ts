/* Places and areas, in units, wherever they are. */

export type Point = Readonly<{ x: number; y: number }>
export type Rect = Point & Readonly<{ width: number; height: number }>

/** The middle of a rectangle. */
export const middleOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})
