import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { isTalkedTo } from "../standing"
import type { GameState } from "../state"
import type { World } from "../world"
import { castOf, doing, enter, isDue, walkOut, withoutCue } from "./cast"
import { beatOf, hasDone, underWay } from "./deeds"
import { settleDown, upAgain } from "./seated"
import { comeIn } from "./visits"

/*
 * The day on which all three of the affair are in the inn, see affair.ts: Gordon Pell has a
 * room, Bianca is on her way, and Helen Pell comes in between.
 */

/** Helen as she comes in: for a room, unless she knows what she came for, or none is free. */
const helenComes = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const state = withoutCue(before, "helenComes")
  const today = todayOf(state, config)
  const isRoomFree = roomsFreeOn(world, state, today, config).length > 0
  if (hasDone(state, "affair-2", "told") || !isRoomFree)
    return enter(world, state, "helen")
  const alarm =
    (today + 1) * MINUTES_PER_DAY + config.stories.affair.helen.wakes
  return hasDone(state, "affair-2", "hinted")
    ? comeIn(world, state, "helenKnowing", config, {
        alarm,
        toTell: "helenAsks",
      })
    : comeIn(world, state, "helen", config, { alarm, toTell: "helenIsAtEase" })
}

/** Her a step further who has no room: she sits down in the lobby until late. */
const stepSitting = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const her = castOf(state, "helen")
  if (!her || isTalkedTo(state.players, "helen")) return state
  const { affair } = config.stories
  if (her.does === "leaves") return walkOut(world, state, her, config)
  if (her.does !== "sits")
    return settleDown(world, state, her, "helenSits", config)
  const { day } = beatOf(state, "affair-3")!
  const isOver =
    timeOf(state, config) >= day * MINUTES_PER_DAY + affair.helen.until
  return isOver
    ? doing(state, upAgain(world, her), "leaves", "helenGivesUp")
    : state
}

/** What of that day goes on in a step. */
export const stepMeeting = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!underWay(state, "affair-3")) return state
  const come = isDue(state, "helenComes", config)
    ? helenComes(world, state, config)
    : state
  return stepSitting(world, come, config)
}
