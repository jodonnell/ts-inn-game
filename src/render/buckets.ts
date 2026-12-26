import { RUG_HEIGHT } from "./rugs"
import {
  flat,
  glazed,
  join,
  polished,
  rod,
  spindle,
  type Area,
  type Corner,
  type Corner3,
} from "@/src/shared/render/shapes"

/*
 * The buckets that catch what drips through the roof, around the origin.
 */

const TIN = { body: 0xa9b8c4, rim: 0xdfe8ee, inside: 0x5f6d78 }
export const WATER = 0x7fc4ee

/** How many ways one looks, from empty to full. */
export const BUCKET_LOOKS = 5

const HEIGHT = 0.4
/** How far up its water is with hardly any in it, and once it is full, as a part of that. */
const LEVELS = { low: 0.3, high: 0.93 }

const round = (radius: number, sides = 16): Corner[] =>
  Array.from({ length: sides }, (_, i) => {
    const way = (i / sides) * 2 * Math.PI
    return [radius * Math.cos(way), radius * Math.sin(way)]
  })

/** One that is so full, from 0 to 1. */
export const bucketShape = (
  share: number,
  { width, depth }: Pick<Area, "width" | "depth">,
) => {
  const top = (Math.min(width, depth) / 2) * 0.96
  const foot = top * 0.72
  const bottom = RUG_HEIGHT + 0.004
  /** How wide it is inside at so much of its height. */
  const wideAt = (up: number) => foot + (top - foot) * up - 0.02
  const at = { x: 0, z: 0 }
  const level = LEVELS.low + (LEVELS.high - LEVELS.low) * share
  const handle = Array.from({ length: 9 }, (_, i): Corner3 => {
    const way = (i / 8) * Math.PI
    return [
      -top * 0.96 * Math.cos(way),
      bottom + HEIGHT - 0.02 + 0.03 * Math.sin(way),
      top * 0.8 * Math.sin(way),
    ]
  })
  return join([
    polished(
      spindle(
        at,
        [
          [0, bottom],
          [foot, bottom],
          [top * 0.97, bottom + HEIGHT - 0.03],
          [top, bottom + HEIGHT - 0.03],
          [top, bottom + HEIGHT],
          [top - 0.03, bottom + HEIGHT],
        ],
        TIN.body,
        20,
      ),
    ),
    // Its inside, which faces the other way
    spindle(
      at,
      [
        [top - 0.03, bottom + HEIGHT],
        [wideAt(0.1), bottom + 0.04],
        [0, bottom + 0.04],
      ],
      TIN.inside,
      20,
    ),
    polished(rod(handle, 0.012, TIN.rim)),
    ...(share > 0
      ? [glazed(flat(round(wideAt(level)), bottom + HEIGHT * level, WATER))]
      : []),
  ])
}
