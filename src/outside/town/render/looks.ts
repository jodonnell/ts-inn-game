import type { HouseId } from "@/src/outside/town/sim/map/kinds"
import type { Layer } from "./mason"

/* What each house looks like. Each has a colour, a roof and a shape of its own, to be told by. */

type RoofKind =
  /** Ridges that go east, or south */
  "east" | "south" | "flat"

/** What is on flat roofs is said elsewhere: see dinerRoof.ts. */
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
  door: number
  /** Walls inside, below and above. */
  inside?: readonly [number, number]
  insideLayer?: Layer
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
  diner: {
    ...{ wall: 0xb9c0cc, layer: "plain", trim: 0xf0a0b4, base: 0x8a3044 },
    ...{ floors: [2.7], roof: "flat", roofColor: 0x4c5062, rises: 0.5 },
    ...{ door: 0xb03a4c, glass: 0xffd9b0 },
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
    ...{ door: 0x2f6fae, glass: 0xd2ecb4 },
    ...{ inside: [0x6f8296, 0xe2e8ea], insideLayer: "plaster" },
    lamps: [
      ...lampsAt(0xd6f0b0, 1.7, [3, 5.2], [6.8, 3.6]),
      { at: [13, 5.4], color: 0xffe0b0, power: 1.5, channel: "dying" },
    ],
  },
  workshop: {
    ...{ wall: 0x8a6a48, layer: "planks", trim: 0xd9c39a, base: 0x54483f },
    ...{ floors: [2.5], roof: "east", roofColor: 0x6a4238, rises: 1.7 },
    ...{ door: 0x3f6f72, glass: 0xffb868 },
    ...{ inside: [0x6e5138, 0xb8935f], insideLayer: "planks" },
    lamps: lampsAt(0xffab58, 1.8, [4.6, 2.4], [1.8, 3.6]),
  },
  bunkhouse: {
    ...{ wall: 0x6f5a44, layer: "planks", trim: 0xb98f5a, base: 0x443a34 },
    ...{ floors: [2.5], roof: "south", roofColor: 0x4d5a48, rises: 1.5 },
    ...{ door: 0x9a4636, glass: 0xffa858 },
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
    ...{ door: 0x2f6fae },
  },
}
