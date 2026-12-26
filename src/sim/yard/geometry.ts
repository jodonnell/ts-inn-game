import type { Point, Rect } from "@/src/shared/sim/places"
import { nearby } from "./nearby"

/*
 * Ways and flights in the yard. A way is a whole number, so that two windows can send it
 * and work out the same from it: 0 is east, and it goes on to the south.
 */

/** So many ways there are all round. */
export const TURN = 4096

const ONE = 1 << 14
const SINES = Array.from(
  { length: TURN },
  (_, way) => Math.round(Math.sin((2 * Math.PI * way) / TURN) * ONE) + 0,
)

/** Any whole number as a way. */
export const wayOf = (way: number) => ((way % TURN) + TURN) % TURN

/** So far in a way. */
export const along = (way: number, far: number): Point => ({
  // Never the zero below zero, which JSON doesn't have
  x: Math.round((SINES[wayOf(way + TURN / 4)] * far) / ONE) + 0,
  y: Math.round((SINES[wayOf(way)] * far) / ONE) + 0,
})

export const wayTo = (from: Point, to: Point) =>
  wayOf(
    Math.round(
      (Math.atan2(to.y - from.y, to.x - from.x) / Math.PI) * 0.5 * TURN,
    ),
  )

/** How far it is from one way to another, by the short side: below zero to the left. */
export const turned = (from: number, to: number) =>
  wayOf(to - from + TURN / 2) - TURN / 2

export const farBetween = (one: Point, other: Point) =>
  Math.hypot(other.x - one.x, other.y - one.y)

type Ground = Readonly<{
  size: Readonly<{ width: number; height: number }>
  things: readonly Rect[]
}>

/** Where a walk along one axis ends, before what lies from here to there. */
const upTo = (start: number, end: number, from: number, to: number) => {
  // Who is in it already may get out.
  if (end > start && start <= from) return Math.min(end, from)
  if (end < start && start >= to) return Math.max(end, to)
  return end
}

const between = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(most, value))

/**
 * Where somebody gets who goes so far: first along x and then along y, each up to what is in
 * the way, so that they slide along it. Their body is a square that reaches so far each way.
 */
export const slide = (
  { size, things }: Ground,
  place: Point,
  by: Point,
  radius: number,
): Point => {
  let x = place.x + by.x
  const near = nearby(
    things,
    Math.min(place.x, x) - radius,
    Math.min(place.y, place.y + by.y) - radius,
    Math.max(place.x, x) + radius,
    Math.max(place.y, place.y + by.y) + radius,
  )
  for (const thing of near)
    if (place.y > thing.y - radius && place.y < thing.y + thing.height + radius)
      x = upTo(place.x, x, thing.x - radius, thing.x + thing.width + radius)
  x = between(x, radius, size.width - radius)
  let y = place.y + by.y
  for (const thing of near)
    if (x > thing.x - radius && x < thing.x + thing.width + radius)
      y = upTo(place.y, y, thing.y - radius, thing.y + thing.height + radius)
  return { x, y: between(y, radius, size.height - radius) }
}

/** At which share of a straight flight it meets the first of these, or null. */
export const meets = (
  from: Point,
  to: Point,
  things: readonly Rect[],
  /** How far around them it already does. */
  wide = 0,
): number | null => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  let first: number | null = null
  const near = nearby(
    things,
    Math.min(from.x, to.x) - wide,
    Math.min(from.y, to.y) - wide,
    Math.max(from.x, to.x) + wide,
    Math.max(from.y, to.y) + wide,
  )
  for (const { x, y, width, height } of near) {
    let [enters, leaves] = [0, 1]
    for (const [at, by, low, high] of [
      [from.x, dx, x - wide, x + width + wide],
      [from.y, dy, y - wide, y + height + wide],
    ]) {
      if (by === 0) {
        if (at <= low || at >= high) leaves = -1
        continue
      }
      const [one, other] = [(low - at) / by, (high - at) / by]
      enters = Math.max(enters, Math.min(one, other))
      leaves = Math.min(leaves, Math.max(one, other))
    }
    if (enters < leaves && (first === null || enters < first)) first = enters
  }
  return first
}

/** The same for somebody round. */
export const meetsCircle = (
  from: Point,
  to: Point,
  middle: Point,
  radius: number,
): number | null => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  const [mx, my] = [from.x - middle.x, from.y - middle.y]
  const left = mx * mx + my * my - radius * radius
  if (left <= 0) return 0
  const a = dx * dx + dy * dy
  const b = mx * dx + my * dy
  const root = b * b - a * left
  if (a === 0 || b >= 0 || root < 0) return null
  const share = (-b - Math.sqrt(root)) / a
  return share <= 1 ? share : null
}
