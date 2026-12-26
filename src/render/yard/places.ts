import type { Point } from "@/src/shared/sim/places"

/** Whoever is this far from where they were drawn is somewhere else. */
const FAR = 6400
/** After so many steps, a third is left of what they are drawn off by. */
const FADES = 1.3
/** Nothing is foreseen further than this, in steps. */
const MOST_AHEAD = 1.2

type Drawn = {
  x: number
  y: number
  byX: number
  byY: number
  offX: number
  offY: number
}

/**
 * Where to draw whoever moves, between two steps and ahead of the last one: they go on as
 * they did in it. If the next step was another, that shows little by little.
 */
export const createPlaces = () => {
  const all = new Map<string, Drawn>()
  return (
    id: string,
    previous: Point,
    current: Point,
    /** How far it is from the last step to now: below zero for before it. */
    ahead: number,
    /** How many steps went by since the last picture. */
    passed: number,
  ): Point => {
    const share = Math.max(-1, Math.min(MOST_AHEAD, ahead))
    const [byX, byY] = [current.x - previous.x, current.y - previous.y]
    const x = current.x + byX * share
    const y = current.y + byY * share
    const drawn = all.get(id)
    if (!drawn) {
      all.set(id, { x, y, byX, byY, offX: 0, offY: 0 })
      return { x, y }
    }
    // Where they would have been without news of them
    let offX = drawn.x + drawn.byX * passed - x
    let offY = drawn.y + drawn.byY * passed - y
    if (Math.hypot(offX, offY) > FAR) offX = offY = 0
    const left = Math.exp(-passed / FADES)
    // Only what they are off by fades, not what they walk.
    Object.assign(drawn, { byX, byY, offX: offX * left, offY: offY * left })
    drawn.x = x + drawn.offX
    drawn.y = y + drawn.offY
    return { x: drawn.x, y: drawn.y }
  }
}
export type Places = ReturnType<typeof createPlaces>
