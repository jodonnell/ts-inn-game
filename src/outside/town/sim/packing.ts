import { gunOf } from "@/src/outside/combat/sim/raid/kit"
import { FOUND, placesIn } from "./gives"
import type { LootId } from "./place"

/*
 * How things lie in a backpack: each takes cells of it, and can be turned. Nothing puts itself
 * in order there. So one that is badly packed holds less than it has places.
 */

/** Something in a backpack, by the cell of its upper left corner. */
export type Packed = Readonly<{
  what: LootId
  x: number
  y: number
  isTurned?: true
}>
export type Pack = readonly Packed[]
export type Way = "up" | "down" | "left" | "right"
export type Shape = Readonly<{ width: number; height: number }>
export type Place = Readonly<{ x: number; y: number }> & Shape

/** How much room there is: the places of a backpack, or the cells of anything else. */
export type Room = number | Readonly<{ columns: number; rows: number }>

/**
 * The cells of a backpack, as many as it has places. In two rows all can be fitted in that it
 * has places for, which it can't in three: large things take two.
 */
export const cellsIn = (places: Room) =>
  typeof places === "number"
    ? { columns: Math.ceil(places / 2), rows: 2 }
    : places

/** What goes into one's pockets takes no cells at all. */
export const shapeOf = (what: LootId, isTurned?: boolean): Shape => {
  const { size } = FOUND[what]
  const [long, short] = size === 4 ? [2, 2] : [size, Math.min(size, 1)]
  return isTurned
    ? { width: short, height: long }
    : { width: long, height: short }
}

export const placeOf = ({ what, x, y, isTurned }: Packed): Place => ({
  ...{ x, y },
  ...shapeOf(what, isTurned),
})

export const isApart = (one: Place, other: Place): boolean =>
  one.x + one.width <= other.x ||
  other.x + other.width <= one.x ||
  one.y + one.height <= other.y ||
  other.y + other.height <= one.y

export const whatIn = (pack: Pack): readonly LootId[] =>
  pack.map(({ what }) => what)

/** Whether something can lie there, beside all of these. */
export const fitsAt = (pack: Pack, places: Room, one: Packed): boolean => {
  const { columns, rows } = cellsIn(places)
  const place = placeOf(one)
  return (
    place.x >= 0 &&
    place.y >= 0 &&
    place.x + place.width <= columns &&
    place.y + place.height <= rows &&
    pack.every((each) => isApart(place, placeOf(each)))
  )
}

const lying = (
  what: LootId,
  x: number,
  y: number,
  isTurned?: boolean,
): Packed => ({ ...{ what, x, y }, ...(isTurned && { isTurned: true }) })

/** Each cell, row by row. */
const allCells = (places: Room) => {
  const { columns, rows } = cellsIn(places)
  return Array.from({ length: columns * rows }, (_, i) => ({
    x: i % columns,
    y: Math.floor(i / columns),
  }))
}

/** Whether they have such a weapon already: two shotguns are no more than one. */
export const hasSuch = (pack: Pack, what: LootId): boolean => {
  const kind = gunOf(what)?.kind
  return (
    kind !== undefined && pack.some((each) => gunOf(each.what)?.kind === kind)
  )
}

/** Where something fits in as the rest lies now: turned only if it has to be. */
export const gapFor = (
  pack: Pack,
  places: Room,
  what: LootId,
): Packed | null => {
  // Nobody carries two, but they can lie side by side at home.
  if (typeof places === "number" && hasSuch(pack, what)) return null
  for (const isTurned of [false, true])
    for (const { x, y } of allCells(places)) {
      const one = lying(what, x, y, isTurned)
      if (fitsAt(pack, places, one)) return one
    }
  return null
}

/** With all of these besides, the largest first, or null if not all of them fit. */
const withAll = (
  pack: Pack,
  places: Room,
  more: readonly LootId[],
): Pack | null => {
  let all = pack
  for (const what of more.toSorted(
    (one, other) => FOUND[other].size - FOUND[one].size,
  )) {
    const gap = gapFor(all, places, what)
    if (!gap) return null
    all = [...all, gap]
  }
  return all
}

/** With as many of these as fit, whatever comes first before the others, and which those are. */
export const putAll = (
  pack: Pack,
  places: Room,
  more: readonly LootId[],
): Readonly<{ pack: Pack; put: readonly number[] }> => {
  let best = pack
  let put: readonly number[] = []
  more.forEach((_, i) => {
    const next = [...put, i]
    const all = withAll(
      pack,
      places,
      next.map((at) => more[at]),
    )
    if (all) [best, put] = [all, next]
  })
  return { pack: best, put }
}

/** A backpack with just these in it, well packed. */
export const packOf = (
  all: readonly LootId[],
  places: Room = placesIn([]),
): Pack => putAll([], places, all).pack

/** With one of them lying there instead, if it can. Else it is the very same as before. */
export const movedTo = (
  pack: Pack,
  places: Room,
  i: number,
  to: Omit<Packed, "what">,
): Pack => {
  const own = pack[i]
  if (!own) return pack
  const next = lying(own.what, to.x, to.y, to.isTurned)
  const others = pack.toSpliced(i, 1)
  return fitsAt(others, places, next) ? pack.with(i, next) : pack
}

/** With one of them turned, where it lies or as near to that as it fits. */
export const turned = (pack: Pack, places: Room, i: number): Pack => {
  const own = pack[i]
  if (!own) return pack
  const { width, height } = shapeOf(own.what)
  if (width === height) return pack
  const farTo = ({ x, y }: Readonly<{ x: number; y: number }>) =>
    Math.abs(x - own.x) + Math.abs(y - own.y)
  const isTurned = own.isTurned ? undefined : true
  for (const cell of allCells(places).toSorted(
    (one, other) => farTo(one) - farTo(other),
  )) {
    const next = movedTo(pack, places, i, {
      ...cell,
      ...(isTurned && { isTurned }),
    })
    if (next !== pack) return next
  }
  return pack
}

const STEPS: Readonly<Record<Way, readonly [number, number]>> = {
  ...{ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] },
}

/** With one of them at the next place on that side where it fits. */
export const shoved = (pack: Pack, places: Room, i: number, way: Way): Pack => {
  const own = pack[i]
  if (!own) return pack
  const [dx, dy] = STEPS[way]
  const { columns } = cellsIn(places)
  for (let far = 1; far < columns; far++) {
    const to = { ...own, x: own.x + dx * far, y: own.y + dy * far }
    const next = movedTo(pack, places, i, to)
    if (next !== pack) return next
  }
  return pack
}

/** Whether all of it can lie like that. */
export const isWellPacked = (pack: Pack, places: Room): boolean =>
  pack.every((each, i) => fitsAt(pack.slice(0, i), places, each))
