/* Places and areas, in units, wherever they are. */

export type Point = Readonly<{ x: number; y: number }>
export type Rect = Point & Readonly<{ width: number; height: number }>
