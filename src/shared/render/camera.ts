/*
 * The camera looks at the inn from the south-east, down at 30 degrees, with no
 * perspective: things are the same size near and far. So up the screen is
 * north-west on the map, and a square tile looks twice as wide as it is tall.
 */

/** A point on the screen, x to the right and y down. */
export type ScreenPoint = Readonly<{ x: number; y: number }>

export type WindowSize = Readonly<{ width: number; height: number }>
