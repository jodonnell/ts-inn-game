import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  blockAt,
  movesIn,
  laidOut,
  slotsIn,
  twistedId,
  worldAreas,
} from "@/src/outside/town/sim/map/twisted"
import type { Night } from "@/src/outside/town/sim/state"
import type { Point, Rect } from "@/src/shared/sim/places"
import { HUNT } from "./numbers"
import { standBy } from "./standing"
import type { SpotterState, Trace, TwistedYard } from "./state"

/* How the town changes: the walker never sees it happen, but the pilot does. */

const TILE = 3200
/** So many ways are thought of, and the one in which most is elsewhere is taken. */
const TRIES = 40

const isUnseen = ({ x, y, width, height }: Rect, from: Point) =>
  Math.hypot(
    Math.max(x - from.x, 0, from.x - x - width),
    Math.max(y - from.y, 0, from.y - y - height),
  ) > HUNT.sight

/** The town with its places elsewhere, but for those that the walker may see from there. */
export const shifted = (
  map: TwistedId,
  walker: Point,
  seed: number,
  now: number,
): TwistedId => {
  const slots = slotsIn(map)
  const canGo = worldAreas(map).map((area) => isUnseen(area, walker))
  const stays = slots.map((part, block) => (canGo[block] ? null : part))
  let best = map
  let most = 0
  for (let i = 0; i < TRIES; i += 1) {
    const parts = laidOut(
      stays,
      () => true,
      (most, block) => chance(seed, `shift ${i} ${block}`, now, most),
    )
    if (!parts) continue
    const next = twistedId(parts)
    const isFine = worldAreas(next).every(
      (area, block) => !canGo[block] || isUnseen(area, walker),
    )
    const many = slotsIn(next).filter((slot, at) => slot !== slots[at]).length
    if (isFine && many > most) [best, most] = [next, many]
  }
  return best
}

/** What was in a block goes with it. */
const alongIn = (was: TwistedId, is: TwistedId) => {
  const [from, to] = [movesIn(was), movesIn(is)]
  return <T extends Point>(who: T): T => {
    const block = blockAt(was, who)
    if (block < 0) return who
    const x = who.x + (to[block].x - from[block].x) * TILE
    const y = who.y + (to[block].y - from[block].y) * TILE
    return { ...who, x, y }
  }
}
/** The trail in the town as it is now. */
export const trailAlong = (
  scent: readonly Trace[],
  was: TwistedId,
  is: TwistedId,
) => scent.map(alongIn(was, is))

/** What somebody dropped, in the town as it is now. */
export const dropsAlong = (
  night: Night,
  was: TwistedId,
  is: TwistedId,
): Night => {
  if (!night.drops) return night
  const along = alongIn(was, is)
  const drops = Object.entries(night.drops).map(([id, drop]) => [
    id,
    along(drop),
  ])
  return { ...night, drops: Object.fromEntries(drops) as Night["drops"] }
}

/** The same yard in the town as it is now, with who is in a place that has moved. */
export const goneAlong = (yard: TwistedYard, map: TwistedId): TwistedYard => {
  const along = alongIn(yard.map, map)
  // Something may stand from now on where they are.
  const foes = Object.entries(yard.foes).map(([id, foe]) => {
    const gone = along(foe)
    return [id, { ...gone, ...standBy(map, { x: gone.x, y: gone.y }) }]
  })
  return { ...yard, map, foes: Object.fromEntries(foes) as TwistedYard["foes"] }
}

export type ShiftLight = "green" | "yellow" | "red"
/**
 * What the pilot is shown of when the town moves: green while it stays as it is, yellow shortly
 * before it can move, and red from then on, when it does as soon as the walker is on the lanes.
 */
export const shiftLight = ({
  hunt: { shiftsFrom },
  step,
}: Pick<SpotterState, "hunt" | "step">): ShiftLight => {
  if (step >= shiftsFrom) return "red"
  return shiftsFrom - step <= HUNT.shifts.warns ? "yellow" : "green"
}
