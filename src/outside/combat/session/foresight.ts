import { momentOf, type AnyState } from "@/src/shared/sim/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import type { GameFrame } from "@/src/shared/session/rules"

/*
 * What who has joined a fight sees of it. Their window runs the rules on from the last state
 * that came, on what they have done since: so all is where it will be by the time that this
 * reaches the host, and whoever rolls in time on their own screen has rolled in time there.
 * Only what the friend does by then can't be known, who is drawn as they were a moment ago.
 */

type Fought = AnyState & Readonly<{ yard?: Yard }>

/** Further apart in one step, somebody hasn't walked there. */
const FAR = 5000

const between = (from: number, to: number, share: number) =>
  Math.round(from + (to - from) * share)

/** The same fighter as if all that they do were so many steps later. */
const later = (fighter: Fighter, by: number): Fighter => {
  const { rolls, hurt, loads, down, clicks, swings, binds } = fighter
  return {
    ...fighter,
    ...(rolls !== undefined && { rolls: rolls + by }),
    ...(hurt !== undefined && { hurt: hurt + by }),
    ...(loads !== undefined && { loads: loads + by }),
    ...(clicks !== undefined && { clicks: clicks + by }),
    ...(swings !== undefined && { swings: swings + by }),
    ...(binds !== undefined && { binds: binds + by }),
    ...(down && { down: { ...down, since: down.since + by } }),
  }
}

/** A friend at this moment of what has come from the host. */
const friendIn = (
  { previous, current, alpha }: GameFrame<Fought>,
  id: string,
): Fighter | undefined => {
  const from = previous.yard?.fighters[id]
  const to = current.yard?.fighters[id]
  if (!from || !to || farBetween(from, to) > FAR) return to
  return {
    ...to,
    x: between(from.x, to.x, alpha),
    y: between(from.y, to.y, alpha),
  }
}

const withFriends = <State extends Fought>(
  state: State,
  yard: Yard,
  seen: GameFrame<Fought>,
  ownId: string,
): State => {
  const by = momentOf(state) - momentOf(seen.current)
  const fighters = Object.entries(yard.fighters).map(([id, fighter]) => {
    const friend = id === ownId ? undefined : friendIn(seen, id)
    return [id, friend ? later(friend, by) : fighter]
  })
  return {
    ...state,
    yard: {
      ...yard,
      fighters: Object.fromEntries(fighters) as Yard["fighters"],
    },
  }
}

/** What to draw of a fight: the states foreseen, with the friend out of those that came. */
export const foreseenFrame = <State extends Fought>(
  foreseen: Readonly<{ previous: State; current: State }>,
  seen: GameFrame<Fought>,
  ownId: string,
  alpha: number,
): GameFrame<State> | null => {
  const { previous, current } = foreseen
  if (!previous.yard || !current.yard) return null
  return {
    previous: withFriends(previous, previous.yard, seen, ownId),
    current: withFriends(current, current.yard, seen, ownId),
    alpha,
  }
}
