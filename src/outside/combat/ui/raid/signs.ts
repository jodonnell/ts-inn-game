import type { SpacePoint } from "@/src/shared/render/space"
import type { Heard } from "@/src/outside/combat/sim/raid/hearing"
import type { Point } from "@/src/shared/sim/places"
import type { Foe } from "@/src/outside/combat/sim/yard/state"

/* What tells of those who are about: marks for who is only heard, and signs over the others. */

const TILE = 3200
/** More would only be a wreath. */
export const MOST_MARKS = 5
/** So far from the player they are, in tiles: just outside of what one sees around oneself. */
const RING = 2.9
/** So many ways a mark can be at. One hears no better than that. */
const WAYS = 16
/** From so far to the side something is only heard on that side, in tiles. */
const ASIDE = 7

/** Who of all that are heard gets a mark: the loudest who aren't seen. */
export const marksIn = (
  heard: readonly Heard[],
  isSeen: (id: string) => boolean,
): readonly Heard[] =>
  heard.filter(({ id }) => !isSeen(id)).slice(0, MOST_MARKS)

/** Where the mark for something is, in tiles, for a player who is drawn there. */
export const placeOfMark = (own: SpacePoint, at: Point): SpacePoint => {
  const turn = Math.atan2(at.y / TILE - own.z, at.x / TILE - own.x)
  const step = (2 * Math.PI) / WAYS
  const rough = Math.round(turn / step) * step
  return {
    x: own.x + Math.cos(rough) * RING,
    y: own.y,
    z: own.z + Math.sin(rough) * RING,
  }
}

/** On which side something is heard, from -1 on the left of the window to 1 on the right. */
export const panOf = (from: Point, to: Point): number => {
  const aside = (to.x - from.x - (to.y - from.y)) / Math.SQRT2 / TILE
  return Math.max(-1, Math.min(1, aside / ASIDE)) * 0.9 + 0
}

export type Sign = "dozes" | "wonders" | "seeks" | "sees"
/** For so long they are startled, in steps. */
const STARTLED = 26

/** The sign over somebody's head, if any. */
export const signOf = (
  { mind }: Pick<Foe, "mind">,
  now: number,
): Sign | null => {
  switch (mind?.mood) {
    case "dozes":
      return "dozes"
    case "listens":
    case "looks":
      return "wonders"
    case "seeks":
      return "seeks"
    case "chases":
      return now - mind.since < STARTLED ? "sees" : null
    default:
      return null
  }
}
