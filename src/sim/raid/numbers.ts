import { TURN } from "../yard/geometry"

/*
 * How going out feels, in numbers: see docs/raid.md for what each does. As in the yard, all
 * that takes time is in steps, of which a second has 20, and all that is far in units, of
 * which a tile has 3200. Of a whole turn there are 4096 parts.
 */

const TILE = 3200
const degrees = (many: number) => Math.round((many / 360) * TURN)

export const RAID = {
  sight: {
    /** So far around them one sees in any case, */
    near: 2.2 * TILE,
    /** and before them so far to each side, and so far away. */
    half: degrees(50),
    far: 11 * TILE,
    /** The same for who has stood still for long enough. */
    careful: { half: degrees(30), far: 15.5 * TILE },
    /** Standing still counts from then on, and has all of its effect after so long. */
    ...{ stillAfter: 6, stillFor: 14 },
  },
} as const
export type RaidNumbers = typeof RAID
