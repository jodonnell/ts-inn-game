import type { Point } from "../world"
import type { Arena } from "./arena"
import { along, meets } from "./geometry"
import type { Numbers } from "./numbers"
import type { Shot } from "./state"

/** Something that flies straight on. */
type Flying = Point & Readonly<{ way: number; since: number }>

/** Where it is so far from where it began. */
export const flownTo = ({ x, y, way }: Flying, far: number): Point => {
  const by = along(way, far)
  return { x: x + by.x, y: y + by.y }
}

/** How far a shot has come by a moment. In its first step it comes out of who fired it. */
const farAt = (since: number, now: number, { pistol }: Numbers) =>
  now < since ? -pistol.muzzle : (now - since) * pistol.speed

/** A shot after a step, or null once nothing is left to tell of it. */
export const stepShot = (
  arena: Arena,
  shot: Shot,
  now: number,
  numbers: Numbers,
): Shot | null => {
  const { over, since } = shot
  const { range, lingers } = numbers.pistol
  if (over) return now - over.at < lingers ? shot : null
  const from = farAt(since, now - 1, numbers)
  const to = Math.min(range, farAt(since, now, numbers))
  const share = meets(flownTo(shot, from), flownTo(shot, to), arena.things)
  const ends = (share: number, on: NonNullable<Shot["over"]>["on"]): Shot => ({
    ...shot,
    over: { at: now, far: Math.round(from + (to - from) * share), on },
  })
  if (share !== null) return ends(share, "thing")
  return to >= range ? ends(1, "air") : shot
}
