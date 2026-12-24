/*
 * How far something is on its way from one thing to another, as shares from 0 to 1.
 */

/** A share that starts and ends gently. It stays from 0 to 1. */
export const smooth = (share: number) => {
  const s = Math.min(1, Math.max(0, share))
  return s * s * (3 - 2 * s)
}

/** The number this far of the way from one to another. */
export const lerp = (from: number, to: number, share: number) =>
  from + (to - from) * share

type Spot = Readonly<{ x: number; y: number; z: number }>
export const lerpSpot = (from: Spot, to: Spot, share: number): Spot => ({
  x: lerp(from.x, to.x, share),
  y: lerp(from.y, to.y, share),
  z: lerp(from.z, to.z, share),
})

/** Goes from one share to another in so many seconds from 0 to 1, or at once. */
export const nearing = (
  from: number,
  to: number,
  passed: number,
  over: number,
) => {
  if (over === 0) return to
  const gone = passed / over
  return from < to ? Math.min(to, from + gone) : Math.max(to, from - gone)
}
