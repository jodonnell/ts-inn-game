import type { Side, ThingKind, TownThing } from "./kinds"

/* What stands about outside, place by place. */

const FACES = { n: "north", e: "east", s: "south", w: "west" } as const
export type Row = readonly [
  kind: ThingKind,
  x: number,
  y: number,
  width: number,
  depth: number,
  faces?: keyof typeof FACES,
]
export const standing = (rows: readonly Row[]): readonly TownThing[] =>
  rows.map(([kind, x, y, width, depth, faces = "s"]) => ({
    ...{ kind, x, y, width, depth },
    faces: FACES[faces] as Side,
  }))
