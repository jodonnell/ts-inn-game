import type { HouseId } from "@/src/outside/town/sim/map/kinds"
import type { Layer } from "./mason"
import { COLD, PAINT, WARM } from "./building"

/* What each house looks like. Each has a colour, a roof and a shape of its own, to be told by. */

export type RoofKind =
  /** Ridges that go east, or south */
  "east" | "south" | "hip" | "flat" | "mansard"

export type HouseLook = Readonly<{
  wall: number
  layer: Layer
  trim: number
  base: number
  /** How high it is up to its roof, by floors, the first of which is where one goes in. */
  floors: readonly number[]
  roof: RoofKind
  roofColor: number
  /** How high the roof goes above that. */
  rises: number
  /** What is on its flat roof is said elsewhere: see dinerRoof.ts. */
  isRoofBare?: true
  door: number
  shutters?: number
  /** Shop windows have a cloth over them, in stripes. */
  awning?: readonly [number, number]
  /** Walls inside, below and above. */
  inside?: readonly [number, number]
  insideLayer?: Layer
  /** How many of its windows upstairs somebody has left the light on in, from 0 to 1. */
  lit: number
  /** Where light is inside: x, z, colour, how bright. In tiles from its corner. */
  lamps?: readonly Readonly<{
    at: readonly [x: number, z: number]
    color: number
    power: number
    reach?: number
    channel?: "neon" | "dying"
  }>[]
  /** In its windows, if they shine. */
  glass?: number
}>

const lampsAt = (
  color: number,
  power: number,
  ...all: readonly (readonly [number, number])[]
) => all.map((at) => ({ at, color, power }))

export const HOUSE_LOOKS: Readonly<Record<HouseId, HouseLook>> = {
  boardingHouse: {
    ...{ wall: 0xb0a498, layer: "plaster", trim: 0xd8d0c4, base: 0x6a6472 },
    ...{ floors: [2.6, 1.93], roof: "hip", roofColor: 0x5a5866, rises: 1.87 },
    ...{ door: 0x4a5a6c, shutters: 0x5a6a70, lit: 0.1 },
  },
  bakery: {
    ...{ wall: 0xe8b978, layer: "plaster", trim: 0xfff2d8, base: 0x8c6b52 },
    ...{ floors: [2.5, 1.68], roof: "south", roofColor: 0xa8503a, rises: 1.58 },
    ...{ door: 0x7a4a2c, awning: [0xf6ead0, 0xd8893e], lit: 0.4, glass: WARM },
    ...{ inside: [0xc98d5a, 0xf5dfb4] },
    lamps: [
      ...lampsAt(WARM, 1.9, [3, 6.8], [7.6, 6.8]),
      ...lampsAt(0xff8a3c, 1.7, [1.8, 2.4]),
      ...lampsAt(WARM, 0.9, [7.4, 2.4]),
    ],
  },
  chemist: {
    ...{ wall: 0x9cc4b0, layer: "plaster", trim: 0xf4f0e0, base: 0x556a68 },
    ...{
      floors: [2.6, 1.76],
      roof: "mansard",
      roofColor: 0x55617c,
      rises: 1.22,
    },
    ...{ door: 0x2f5f52, awning: [0xe9f2e4, 0x5a9c80], lit: 0.3 },
    ...{ glass: 0xd8f5da, inside: [0x6d9a88, 0xe8efdc] },
    lamps: [
      ...lampsAt(0xd4ffd8, 1.7, [3, 8.4], [9, 9]),
      ...lampsAt(0xffd9a0, 1.1, [6.4, 2.6]),
    ],
  },
  wash: {
    ...{ wall: 0x8fb8d6, layer: "plaster", trim: 0xf6f4ec, base: 0x5b6d88 },
    ...{ floors: [2.5], roof: "flat", roofColor: 0x5a5f70, rises: 0.5 },
    ...{ door: 0x36648c, lit: 0, glass: 0xc8f2ff },
    ...{ inside: [0x6fa3c4, 0xe6f1f2], insideLayer: "tiles" },
    lamps: [
      ...lampsAt(0xc4f0ff, 2.1, [3, 5.6], [8, 6]),
      { at: [5.5, 1.8], color: 0xc4f0ff, power: 1, channel: "dying" },
    ],
  },
  undertaker: {
    ...{ wall: 0x6c6284, layer: "plaster", trim: 0xcfc4d8, base: 0x40394f },
    ...{ floors: [2.6, 1.76], roof: "east", roofColor: 0x3d3a52, rises: 1.73 },
    ...{ door: 0x2c2438, lit: 0.25, glass: 0xffc98a },
    ...{ inside: [0x4c3a52, 0x8f7a96] },
    lamps: [
      ...lampsAt(0xffb878, 1.5, [2.4, 6.6], [7.6, 6]),
      ...lampsAt(0xffb878, 1, [5.6, 2.2]),
    ],
  },
  hardware: {
    ...{ wall: 0xb5563f, layer: "brick", trim: 0xf0dfb8, base: 0x6b4038 },
    ...{ floors: [2.7, 1.68], roof: "flat", roofColor: 0x6a5a58, rises: 0.7 },
    ...{ door: 0x3e6a48, awning: [0xf0dfb8, 0x4b7f58], lit: 0.2, glass: WARM },
    ...{ inside: [0x8f6a48, 0xd8bd90], insideLayer: "planks" },
    lamps: lampsAt(WARM, 1.8, [7.6, 5.8], [8, 10.6], [1.8, 8.8]),
  },
  church: {
    ...{ wall: 0xc9bfb4, layer: "slabs", trim: 0xe8dfd0, base: 0x8a8290 },
    ...{ floors: [4.4], roof: "east", roofColor: 0x58708a, rises: 2.59 },
    ...{ door: 0x6a4028, lit: 0, glass: 0xffa95c },
    ...{ inside: [0xa99c90, 0xd9cdbe], insideLayer: "slabs" },
    lamps: [
      ...lampsAt(0xffb060, 1.8, [6.6, 6.4], [14.4, 7]),
      ...lampsAt(0xff9a50, 1, [2, 9], [15.4, 2]),
    ],
  },
  school: {
    ...{ wall: 0xc87850, layer: "brick", trim: 0xf2e6c8, base: 0x7c5548 },
    ...{ floors: [2.7, 1.93], roof: "hip", roofColor: 0x5b6b62, rises: 1.73 },
    ...{ door: 0x3f7090, lit: 0.15, glass: 0xfff0b8 },
    ...{ inside: [0x7ea08a, 0xeae0b8] },
    lamps: [
      ...lampsAt(0xfff0c0, 1.5, [5, 3.4], [10, 8.6]),
      { at: [18, 8.6], color: 0xe8f4d8, power: 1.6, channel: "dying" },
      { at: [14.4, 3], color: 0xa9c8ff, power: 1.4, channel: "neon" },
    ],
  },
  cinema: {
    ...{ wall: 0x8c3f58, layer: "plaster", trim: 0xf2c878, base: 0x4a2438 },
    ...{ floors: [3, 2.18], roof: "flat", roofColor: 0x4a4458, rises: 0.9 },
    ...{ door: 0xc89040, lit: 0, glass: 0xffc070 },
    ...{ inside: [0x5c2338, 0x9c4055] },
    lamps: [
      ...lampsAt(0xffb060, 1.8, [6, 12.6], [12.4, 12.4]),
      { at: [9.4, 2], color: 0xa8c8ff, power: 2.4, reach: 9, channel: "neon" },
      ...lampsAt(0xffa050, 1, [17, 12]),
    ],
  },
  petrol: {
    ...{ wall: 0xeee6d2, layer: "plaster", trim: 0xd8483c, base: 0x9a4038 },
    ...{ floors: [2.6], roof: "flat", roofColor: 0x6e7282, rises: 0.6 },
    ...{ door: 0xd8483c, lit: 0, glass: 0xf4fbe0 },
    ...{ inside: [0xcf5a48, 0xf2efe0], insideLayer: "tiles" },
    lamps: [
      ...lampsAt(0xf4ffe4, 2, [3.6, 7.4], [8.4, 7.4]),
      ...lampsAt(WARM, 0.9, [5, 2]),
    ],
  },
  station: {
    ...{ wall: 0xd8c08c, layer: "plaster", trim: 0x7a3f34, base: 0x6e5a50 },
    ...{ floors: [3.4], roof: "east", roofColor: 0x476a66, rises: 1.87 },
    ...{ door: 0x7a3f34, lit: 0, glass: 0xffd08a },
    ...{ inside: [0x7f6a50, 0xe4d2a4] },
    lamps: [
      ...lampsAt(0xffc880, 2, [3.6, 6.4], [13, 7.6], [20, 6]),
      ...lampsAt(0xffc880, 1.4, [26, 5.4]),
    ],
  },
  hotel: {
    ...{ wall: 0xf0dcc0, layer: "plaster", trim: 0xfff6e0, base: 0x9c8a80 },
    ...{
      floors: [3.2, 1.85, 1.85, 1.68],
      roof: "mansard",
      roofColor: 0x4a7c74,
    },
    ...{ rises: 1.87, door: 0xb8862c, lit: 1, glass: 0xffdf9a },
    ...{ inside: [0x7a2c34, 0xd8b070] },
    lamps: [
      ...lampsAt(0xffcf80, 2.4, [13.4, 6.4], [13.4, 11]),
      ...lampsAt(0xffcf80, 1.8, [4, 9.4], [22.4, 9.6]),
      ...lampsAt(0xffb870, 1, [4.4, 2.4], [22, 2.6]),
    ],
  },
  narrowHouse: {
    ...{ wall: 0xe0c860, layer: "plaster", trim: 0xfaf0d0, base: 0x7c7058 },
    ...{
      floors: [2.4, 1.68, 1.68],
      roof: "south",
      roofColor: 0x9c4a3c,
      rises: 1.3,
    },
    ...{ door: 0x3c6f8c, shutters: 0x3c6f8c, lit: 0.35 },
  },
  schoolHouse: {
    ...{ wall: 0xa9b87c, layer: "plaster", trim: 0xf4ecd0, base: 0x6c705c },
    ...{ floors: [2.5, 1.76], roof: "south", roofColor: 0x8c5a40, rises: 1.73 },
    ...{ door: 0xa84a38, shutters: 0xe8dcb8, lit: 0.3 },
  },
  greenHouse: {
    ...{ wall: 0x74a890, layer: "plaster", trim: 0xf2ead2, base: 0x586c64 },
    ...{ floors: [2.4, 1.76, 1.6], roof: "south", roofColor: 0x6b5468 },
    ...{ rises: 1.44, door: 0xd8a03c, shutters: 0x3f6656, lit: 0.3 },
  },
  pinkHouse: {
    ...{ wall: 0xe49c98, layer: "plaster", trim: 0xfdf0e0, base: 0x8a6468 },
    ...{ floors: [2.4, 1.76], roof: "east", roofColor: 0x7a4a4c, rises: 1.58 },
    ...{ door: 0x5a4a78, shutters: 0xfdf0e0, lit: 0.5 },
  },
  northVilla: {
    ...{ wall: 0xd6ccb8, layer: "plaster", trim: 0x6a8ca8, base: 0x77707c },
    ...{ floors: [2.5, 1.68], roof: "hip", roofColor: 0x4c627c, rises: 1.58 },
    ...{ door: PAINT.blue, shutters: 0x6a8ca8, lit: 0.4 },
  },
  diner: {
    ...{ wall: 0xb9c0cc, layer: "plain", trim: 0xf0a0b4, base: 0x8a3044 },
    ...{ floors: [2.7], roof: "flat", roofColor: 0x4c5062, rises: 0.5 },
    isRoofBare: true,
    ...{ door: 0xb03a4c, lit: 0, glass: 0xffd9b0 },
    ...{ inside: [0xb84a58, 0xf0e6d4], insideLayer: "tiles" },
    lamps: [
      ...lampsAt(0xffd2a0, 1.7, [3.4, 9.6], [9, 9.4], [14.6, 9.6]),
      ...lampsAt(0xe8f4ff, 1.5, [8, 2.8]),
      { at: [14.4, 3], color: 0xe8f4ff, power: 1.3, channel: "dying" },
      ...lampsAt(0x9cd0ff, 0.9, [1.8, 2.4]),
    ],
  },
  gasStation: {
    ...{ wall: 0xe6e8ea, layer: "plaster", trim: 0x2f6fae, base: 0x4a5870 },
    ...{ floors: [2.7], roof: "flat", roofColor: 0x565a64, rises: 0.5 },
    isRoofBare: true,
    ...{ door: 0x2f6fae, lit: 0, glass: 0xd2ecb4 },
    ...{ inside: [0x6f8296, 0xe2e8ea], insideLayer: "plaster" },
    lamps: [
      ...lampsAt(0xd6f0b0, 1.7, [3, 5.2], [6.8, 3.6]),
      { at: [13, 5.4], color: 0xffe0b0, power: 1.5, channel: "dying" },
    ],
  },
  workshop: {
    ...{ wall: 0x8a6a48, layer: "planks", trim: 0xd9c39a, base: 0x54483f },
    ...{ floors: [2.5], roof: "east", roofColor: 0x6a4238, rises: 1.7 },
    ...{ door: 0x3f6f72, lit: 0, glass: 0xffb868 },
    ...{ inside: [0x6e5138, 0xb8935f], insideLayer: "planks" },
    lamps: lampsAt(0xffab58, 1.8, [4.6, 2.4], [1.8, 3.6]),
  },
  bunkhouse: {
    ...{ wall: 0x6f5a44, layer: "planks", trim: 0xb98f5a, base: 0x443a34 },
    ...{ floors: [2.5], roof: "south", roofColor: 0x4d5a48, rises: 1.5 },
    ...{ door: 0x9a4636, lit: 0, glass: 0xffa858 },
    ...{ inside: [0x5e4732, 0xa27f52], insideLayer: "planks" },
    // One over the stove, one over the table, and one by the bunks that is about to go
    lamps: [
      ...lampsAt(0xffa04c, 1.7, [3, 1.6], [4, 4]),
      { at: [8.8, 3.6], color: 0xffc890, power: 1.2, channel: "dying" },
    ],
  },
  canopy: {
    ...{ wall: 0xf0f2f4, layer: "plain", trim: 0x2f6fae, base: 0x4a5870 },
    ...{ floors: [3.6], roof: "flat", roofColor: 0x7a8090, rises: 0.5 },
    ...{ door: 0x2f6fae, lit: 0 },
  },
  southVilla: {
    ...{ wall: 0xc8876a, layer: "brick", trim: 0xf2e4cc, base: 0x6f5450 },
    ...{ floors: [2.5], roof: "east", roofColor: 0x5e6a50, rises: 1.87 },
    ...{ door: PAINT.green, shutters: 0xf2e4cc, lit: 0.5 },
  },
}

/** Behind curtains upstairs: mostly warm, and now and then somebody's television. */
export const WINDOW_LIGHTS = [WARM, 0xffc98a, 0xff9f5a, 0xffd9a8, COLD] as const
