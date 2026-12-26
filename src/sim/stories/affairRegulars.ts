import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { AFFAIR_BEATS } from "./affair"
import { isStoryOver } from "./beats"
import { hasDone } from "./deeds"
import type { PastBeat } from "./memory"
import { comeIn } from "./visits"

/*
 * Who still comes to the inn once the affair is over: one of the Pells every so many days, by
 * how it came out, and Bianca once, as a guest like any other. Nothing of it is in the state,
 * as it follows from the day of the last beat.
 */

/** That day, or nothing while it goes on. */
export const affairOverOn = ({
  stories,
}: Pick<GameState, "stories">): number | undefined => {
  const past: readonly PastBeat[] = stories?.beats ?? []
  if (!isStoryOver(AFFAIR_BEATS, "affair", past)) return undefined
  return past.findLast(({ beat }) => AFFAIR_BEATS.some(({ id }) => id === beat))
    ?.day
}

const regularIn = (state: GameState): NamedId | undefined => {
  if (hasDone(state, "affair-5-secret", "lied")) return "gordonRegular"
  const isInBusiness = state.stories?.beats.some(
    ({ beat }) => beat === "affair-5-told",
  )
  return isInBusiness ? "helenRegular" : undefined
}

/** The state with one of them on their way in, in the step in which it is time for it. */
export const stepRegulars = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { comes, every, biancaAfter, biancaWakes } =
    config.stories.affair.after.regulars
  const today = todayOf(state, config)
  const at = today * MINUTES_PER_DAY + comes
  const { step, playFrom } = state
  const before = timeOf({ step: step - 1, playFrom }, config)
  if (before >= at || timeOf(state, config) < at) return state
  const over = affairOverOn(state)
  if (
    over === undefined ||
    roomsFreeOn(world, state, today, config).length === 0
  )
    return state
  const days = today - over
  if (days > 0 && days % every === 0) {
    const who = regularIn(state)
    if (who) return comeIn(world, state, who, config)
  }
  const hasBeen = state.arrivals.met?.includes("bianca")
  return days >= biancaAfter && !hasBeen
    ? comeIn(world, state, "bianca", config, {
        alarm: (today + 1) * MINUTES_PER_DAY + biancaWakes,
      })
    : state
}
