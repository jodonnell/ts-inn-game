import { boardAt, isLocked } from "@/src/game/sim/spotter/lock"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Point } from "@/src/shared/sim/places"

/* The way home, which goes by what is painted for as long as the door is locked. */

/** What of that is painted still has to be read, from the nearest to there on. */
export const unread = (
  state: SpotterState,
  from: Point,
): readonly Readonly<{ block: number; at: Point }>[] =>
  isLocked(state)
    ? state.hunt
        .lock!.boards.flatMap(({ block, isRead }, i) =>
          isRead ? [] : [{ block, at: boardAt(state, i) }],
        )
        .toSorted(
          (one, other) => farBetween(from, one.at) - farBetween(from, other.at),
        )
    : []

/** How far it is home from there, by all that has to be read yet. */
export const farHome = (
  state: SpotterState,
  from: Point,
  home: Point,
): number => {
  const stops = [from, ...unread(state, from).map(({ at }) => at), home]
  return stops
    .slice(1)
    .reduce((sum, at, i) => sum + farBetween(stops[i], at), 0)
}
