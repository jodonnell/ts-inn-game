/*
 * The game in 3D, as three.js has it. One tile is one unit: x is the map's x
 * (east), z is its y (south), and y is the height above the floor.
 */

export type SpacePoint = Readonly<{ x: number; y: number; z: number }>
