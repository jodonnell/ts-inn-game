import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { freeSeats } from "../routine"
import { isTalkedTo } from "../standing"
import type { GameState } from "../state"
import type { World } from "../world"
import {
  asksAt,
  castOf,
  doing,
  enter,
  isDue,
  isLate,
  walkMember,
  walkOut,
  withMember,
  withoutCue,
} from "./cast"
import { hasDone, underWay } from "./deeds"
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
  const who = hasDone(state, "affair-2", "hinted") ? "helenKnowing" : "helen"
  return comeIn(world, state, who, config)
}

/** Her a step further who has no room: she sits down in the lobby until late. */
const stepSitting = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const her = castOf(state, "helen")
  if (!her || isTalkedTo(state.players, "helen")) return state
  const { affair, latest } = config.stories
  if (her.does === "leaves") return walkOut(world, state, her, config)
  if (her.does === "sits") {
    const isOver =
      timeOf(state, config) >=
      todayOf(state, config) * MINUTES_PER_DAY + affair.helen.until
    if (!isOver) return state
    const { seat: _, toTell: __, ...up } = her
    void [_, __]
    const says = { line: "helenGivesUp", since: state.step } as const
    return withMember(state, {
      ...{ ...up, says, does: "leaves", since: state.step },
      place: world.seats.find(({ id }) => id === her.seat)?.beside ?? her.place,
    })
  }
  const seat = freeSeats(world, state, config).find(
    ({ kind }) => kind !== "games",
  )
  const goal = seat?.beside ?? asksAt(world, config)
  const walked = walkMember(world, state, her, goal, config)
  if (!walked.isThere && !isLate(state, her, latest, config))
    return walked.state
  const now = doing(
    ...([
      walked.state,
      castOf(walked.state, "helen")!,
      "sits",
      "helenSits",
    ] as const),
  )
  return withMember(now, {
    ...{ ...castOf(now, "helen")!, toTell: "helenSits" },
    ...(seat && walked.isThere && { seat: seat.id, place: seat.down }),
  })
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
