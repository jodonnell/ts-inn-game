import { FOUND } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"

/*
 * Where things lie while one looks into something: each takes cells of a grid, on the side of
 * what was found and in one's backpack. The rules know only how many places a thing takes up.
 * This is for what is seen, and for the arrows that go from one thing to the next.
 */

export type Side = "there" | "pack"
export type Mark = Readonly<{ side: Side; i: number }>
export type Way = "up" | "down" | "left" | "right"

type Shape = Readonly<{ width: number; height: number }>
export type Place = Readonly<{ x: number; y: number }> & Shape
/** All of both sides, each at the number it has there. */
export type Places = Readonly<Record<Side, readonly Place[]>>

/** How many cells are beside each other on the side of what was found. */
export const COLUMNS = 5

/**
 * The cells of a backpack, just as many as it has places. In two rows all fits that it can hold,
 * which it doesn't in three: large things take two.
 */
export const gridOf = (most: number) => ({ columns: most / 2, rows: 2 })

const ONE: Shape = { width: 1, height: 1 }

export const shapeOf = (what: LootId): Shape => {
  const { size } = FOUND[what]
  return size === 4
    ? { width: 2, height: 2 }
    : { width: Math.max(1, size), height: 1 }
}

const isApart = (one: Place, other: Place) =>
  one.x + one.width <= other.x ||
  other.x + other.width <= one.x ||
  one.y + one.height <= other.y ||
  other.y + other.height <= one.y

const isFree = (place: Place, taken: readonly Place[]) =>
  taken.every((each) => isApart(place, each))

/** The first place that is free, row by row. */
const firstFree = (
  shape: Shape,
  taken: readonly Place[],
  columns: number,
): Place => {
  for (let at = 0; ; at++) {
    const place = { x: at % columns, y: Math.floor(at / columns), ...shape }
    if (place.x + shape.width <= columns && isFree(place, taken)) return place
  }
}

/**
 * What was found, in the order it is uncovered in. What is there already stays where it was, and
 * so does the gap that something leaves: nobody wants it to move just as they reach for it.
 */
export const laidOut = (
  there: readonly (LootId | "covered" | null)[],
  before: readonly Place[] = [],
): readonly Place[] => {
  const all: Place[] = []
  there.forEach((what, i) => {
    const was = before[i]
    const shape = what === null || what === "covered" ? ONE : shapeOf(what)
    const isSame =
      was &&
      (what === null ||
        (was.width === shape.width && was.height === shape.height))
    all.push(isSame && isFree(was, all) ? was : firstFree(shape, all, COLUMNS))
  })
  return all
}

/** What is in a backpack: the largest first, as then all fits that it can hold. */
export const packed = (
  pack: readonly LootId[],
  most: number,
): readonly Place[] => {
  const places: Place[] = []
  pack
    .map((what, i) => ({ i, what }))
    .toSorted((one, other) => FOUND[other.what].size - FOUND[one.what].size)
    .forEach(({ i, what }) => {
      const taken = Object.values(places)
      places[i] = firstFree(shapeOf(what), taken, gridOf(most).columns)
    })
  return places
}

/** How far one stretch begins after the other ends. It is less than 0 where they overlap. */
const gap = (from: number, long: number, to: number, toLong: number) =>
  Math.max(to - from - long, from - to - toLong)

/** What the mark goes to from something, of all that can be marked, or null if nothing is there. */
export const nextTo = (
  places: Places,
  all: Readonly<Record<Side, readonly number[]>>,
  mark: Mark,
  way: Way,
): Mark | null => {
  const placeOf = ({ side, i }: Mark): Place | undefined => {
    const place = places[side][i]
    // The backpack is to the right of what was found.
    return place && side === "pack" ? { ...place, x: place.x + COLUMNS } : place
  }
  const from = placeOf(mark)
  if (!from) return null
  const farTo = (to: Place): number => {
    const isAcross = way === "left" || way === "right"
    const ahead = {
      right: to.x - from.x - from.width,
      left: from.x - to.x - to.width,
      down: to.y - from.y - from.height,
      up: from.y - to.y - to.height,
    }[way]
    if (ahead < 0) return Infinity
    const aside = isAcross
      ? gap(from.y, from.height, to.y, to.height)
      : gap(from.x, from.width, to.x, to.width)
    // Rather what is straight ahead, however far, than what is only nearly there.
    return ahead + (aside < 0 ? 0 : 10 * (aside + 1))
  }
  let best: Mark | null = null
  let least = Infinity
  for (const side of ["there", "pack"] as const)
    // Up and down one stays on one's side.
    if (side === mark.side || way === "left" || way === "right")
      for (const i of all[side]) {
        const to = placeOf({ side, i })
        const far = to ? farTo(to) : Infinity
        if (far < least) [best, least] = [{ side, i }, far]
      }
  return best
}
