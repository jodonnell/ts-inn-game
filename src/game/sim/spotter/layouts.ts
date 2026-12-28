import type { Piece, PlaceId } from "@/src/outside/town/sim/map/kinds"
import { REFUGE_TOWN } from "@/src/outside/town/sim/map/refuge"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import { nearestTo } from "@/src/outside/town/sim/reachable"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Point, Rect } from "@/src/shared/sim/places"

/*
 * The ways the world can be. Two rows of firs stand across the forest, between the diner and the
 * crossing and between that and the gas station, and each has gaps. Which of them are open is
 * another matter each time. South of the highway, past the inn, one always gets round.
 */

type Row = Readonly<{
  x: number
  gaps: Readonly<Record<string, readonly [from: number, to: number]>>
}>
const THICK = 2
const ENDS = { north: 6.5, south: 62 }
const ROWS = {
  west: { x: 61, gaps: { path: [16.6, 19.6], lot: [33, 36], road: [53, 62] } },
  east: { x: 86, gaps: { path: [24.2, 27.2], road: [53, 62] } },
} as const satisfies Record<string, Row>

/** What is open in each row. */
export const LAYOUTS = [
  { west: ["path"], east: ["road"] },
  { west: ["lot"], east: ["path"] },
  { west: ["road"], east: ["path"] },
  { west: ["path"], east: ["path"] },
] as const

/** The firs that stand there, in tiles. */
export const wallsIn = (layout: number): readonly Piece[] =>
  (["west", "east"] as const).flatMap((side) => {
    const { x, gaps }: Row = ROWS[side]
    const open = (LAYOUTS[layout][side] as readonly string[])
      .map((gap) => gaps[gap])
      .toSorted(([one], [other]) => one - other)
    const from = [ENDS.north, ...open.map(([, to]) => to)]
    const to = [...open.map(([start]) => start), ENDS.south]
    return from.flatMap((y, i) =>
      to[i] > y ? [{ x, y, width: THICK, depth: to[i] - y }] : [],
    )
  })

const inUnits = ({ x, y, width, depth }: Piece): Rect => ({
  ...{ x: x * TILE, y: y * TILE },
  ...{ width: width * TILE, height: depth * TILE },
})
export const rectsIn = (layout: number) => wallsIn(layout).map(inUnits)

/** Where things can lie, */
export const HIDES: readonly PlaceId[] = [
  ...(["ambulance", "loggers", "bunkhouse", "workshop"] as const),
  ...(["camp", "pumps", "gasStation", "scrapyard"] as const),
]
/** and where a phone hangs. */
export const PHONES: readonly PlaceId[] = ["ambulance", "workshop", "pumps"]

export type Phone = Readonly<{ id: string; at: Point }>
export type Layout = TownMap &
  Readonly<{ hides: readonly Point[]; phones: readonly Phone[] }>

export const spotsOf = (ids: readonly PlaceId[]) =>
  REFUGE_TOWN.places
    .filter(({ id }) => ids.includes(id))
    .map(({ id, at }) => ({
      id,
      at: nearestTo(mapOf("refuge"), { x: at.x * TILE, y: at.y * TILE }),
    }))

const known = new Map<number, Layout>()
/** The town with these firs in it. There is only ever one of each, as the rules keep what they know of it. */
export const layoutOf = (layout: number): Layout => {
  const before = known.get(layout)
  if (before) return before
  const map = mapOf("refuge")
  const made: Layout = {
    ...map,
    things: [
      ...map.things,
      ...rectsIn(layout).map((area) => ({ ...area, kind: "woods" })),
    ],
    hides: spotsOf(HIDES).map(({ at }) => at),
    phones: spotsOf(PHONES),
  }
  known.set(layout, made)
  return made
}
