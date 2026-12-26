import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf } from "../clock"
import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { endBeat, underWay, withDeed } from "./deeds"
import type { Inn, StoryBeat } from "./story"
import { comeIn } from "./visits"

/*
 * The affair of Gordon Pell, who sells conservatories and signs in under another name each
 * time, Bianca, who is his consultant, and Helen Pell, his wife, who has known for longer than
 * anybody thinks. What the two do is never seen or heard: his door is shut.
 */

const HOUR = 60

/** Whether somebody more could have a room that night. */
const hasRoom = ({ world, state, day, config }: Inn): boolean =>
  roomsFreeOn(world, state, day, config).length > 0

/** The events that bring too many, or decide who gets which room. */
const CROWDS = [
  ...["ostranders", "reservation", "double-booked", "vanished"],
  ...["nap-convention", "tour-bus"],
]

export const AFFAIR_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "affair-1", story: "affair", notWith: CROWDS, needs: hasRoom },
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    begins: ({ config }) => config.stories.fromDay,
    start: (world, state, config) =>
      comeIn(world, state, "smith", config, { toTell: "smithAsks" }),
  },
]

/** The state after an answer that has to do with it. */
export const answerInAffair = (
  state: GameState,
  { choice, line }: Answer,
  { stories: { affair } }: Config,
): GameState => {
  const { step, rewards = [] } = state
  if (line === "smithAsks" && choice === "ofCourse") {
    const paid = { amount: affair.pay.silence, paidAt: step }
    return withDeed(
      { ...state, rewards: [...rewards, paid] },
      ...(["affair-1", "paid"] as const),
    )
  }
  return state
}

/** What of it goes on in a step. */
export const stepAffair = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const now = timeOf(state, config)
  const smith = underWay(state, "affair-1")
  // All that is left of his visit is settled by the next evening.
  const until =
    smith && (smith.day + 1) * MINUTES_PER_DAY + config.stories.affair.settledBy
  return until !== undefined && now >= until
    ? endBeat(state, "affair-1")
    : state
}
