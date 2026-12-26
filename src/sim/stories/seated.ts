import type { Config } from "../config"
import { freeSeats } from "../routine"
import type { GameState } from "../state"
import type { World } from "../world"
import { asksAt, castOf, doing, isLate, walkMember, withMember } from "./cast"
import type { StoryLineId } from "./lines"
import type { CastMember } from "./memory"

/*
 * Those of a story who are no guests and sit down in the lobby: see cast.ts.
 */

/**
 * One of them a step nearer to a seat in the lobby, on a settee if one is free, or in it, with
 * this to say to who talks to them. Whoever finds none, or can't get there, stands.
 */
export const settleDown = (
  world: World,
  state: GameState,
  member: CastMember,
  line: StoryLineId,
  config: Config,
): GameState => {
  const free = freeSeats(world, state, config)
  const seat =
    free.find(({ kind }) => kind === "settee") ??
    free.find(({ kind }) => kind === "armchair")
  const goal = seat?.beside ?? asksAt(world, config)
  const walked = walkMember(world, state, member, goal, config)
  if (!walked.isThere && !isLate(state, member, config.stories.latest, config))
    return walked.state
  const now = doing(
    ...([
      walked.state,
      castOf(walked.state, member.who)!,
      "sits",
      line,
    ] as const),
  )
  return withMember(now, {
    ...{ ...castOf(now, member.who)!, toTell: line },
    ...(seat && walked.isThere && { seat: seat.id, place: seat.down }),
  })
}

/** One of them up again, beside the seat that they were in, with nothing more to tell. */
export const upAgain = (world: World, member: CastMember): CastMember => {
  const { seat, toTell: _, ...others } = member
  void _
  const from = world.seats.find(({ id }) => id === seat)
  return { ...others, ...(from && { place: from.beside }) }
}
