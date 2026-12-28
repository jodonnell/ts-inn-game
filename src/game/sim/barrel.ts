import { rainBetween } from "@/src/shared/sim/weather"
import { middleOf } from "@/src/shared/sim/places"
import type { Config } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { pieceIn } from "./places"
import { withMore } from "./portions"
import type { WholeState } from "./state"
import { nowOf } from "./weather"

/*
 * The barrel under the gutter by the front door, once it is built: see projects.ts in src/sim. What
 * falls into it runs through a filter to a tap in the manager's room. How much is in it is worked out
 * from the rain since somebody last took some, and only that is kept.
 */

/**
 * How many portions it holds, and how much rain fills one: so many minutes of the hardest there
 * is. Over a week that comes to between a quarter and a third of what an inn with four people drinks:
 * see docs/last-inn-numbers.md.
 */
export const BARREL = { holds: 6, portion: 90 } as const
/** The most that can be in it. */
export const FULL = BARREL.holds * BARREL.portion

type Has = Pick<WholeState, "town" | "step" | "weather">

/** What is in it, in minutes of the hardest rain. */
export const waterIn = ({ town, step, weather }: Has): number => {
  if (!town?.barrel) return 0
  const { since, left } = town.barrel
  if (!weather) return left
  const [from, to] = [nowOf({ step: since }), nowOf({ step })]
  return Math.min(FULL, left + rainBetween(weather, from, to, FULL - left))
}

/** How many whole portions could be taken now. */
export const isInBarrel = (state: Has): number =>
  Math.floor(waterIn(state) / BARREL.portion)

/** How full it is, from 0 to 1, or null while there is none. */
export const levelOf = (state: Has): number | null =>
  state.town?.barrel ? waterIn(state) / FULL : null

/** Whether somebody there can reach its tap. */
export const isAtBarrel = (
  world: World,
  from: Place,
  config: Config,
): boolean => {
  const found = pieceIn(world, "barrel")
  return (
    found !== null &&
    roomAt(world, from) === roomAt(world, middleOf(found.area)) &&
    isInReach(from, found.area, config)
  )
}

/** The state once somebody has taken all whole portions, which go to the water of the inn. */
export const takeWater = (state: WholeState): WholeState => {
  const portions = isInBarrel(state)
  if (!state.town || portions === 0) return state
  const left = Math.floor(waterIn(state) - portions * BARREL.portion)
  return {
    ...state,
    town: {
      ...withMore(state.town, portions, "water"),
      barrel: { since: state.step, left },
    },
  }
}

/**
 * The state after a step in which the barrel was built, or other weather came. What has fallen by
 * then stays in it, as it couldn't be worked out from the new weather any more.
 */
export const withBarrel = (
  before: WholeState,
  after: WholeState,
): WholeState => {
  const { town } = after
  if (!town) return after
  const isBuilt = before.projects?.barrel && !after.projects?.barrel
  if (isBuilt)
    return {
      ...after,
      town: { ...town, barrel: { since: after.step, left: 0 } },
    }
  if (!town.barrel || before.weather === after.weather) return after
  const left = Math.floor(waterIn(before))
  return { ...after, town: { ...town, barrel: { since: before.step, left } } }
}

/** Whether it can be so by now. */
export const isBarrelRight = ({ town, step, projects }: WholeState): boolean =>
  !town?.barrel || (!projects?.barrel && town.barrel.since <= step)
