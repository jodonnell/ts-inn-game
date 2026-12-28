import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import type { World } from "@/src/sim/world"
import { isOut } from "../people"
import type { WholeState } from "../state"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import { nearFrontDoor } from "./housing"
import { told, walked, withEvents, withGuest } from "./now"
import { VOTE } from "./numbers"
import type { Vote } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * The guests don't like to be alone at the inn, and have voted that somebody always stays in. One
 * of them stands near the front door to say so. They pay for a promise in the late afternoon,
 * unless all who play have been out before that.
 */

const housed = ({ guests }: WholeState): readonly string[] =>
  guests
    .filter(({ room, plan }) => room !== null && plan !== "leave")
    .map(({ id }) => id)

/** Whether somebody is in, and there to mind the inn. */
const isMinded = (state: WholeState): boolean =>
  state.players.some(({ id, away }) => !away && !isOut(state, id))

/**
 * Since when nobody has been in, of whom some are out: as soon as all are, or once whoever has
 * lost the link hasn't come back for a while. It is null as long as somebody is.
 */
const aloneFor = (
  state: WholeState,
  { aloneSince = state.step }: Vote,
): Readonly<{ since: number; isLeft: boolean }> | null => {
  const out = state.players.filter(({ id }) => isOut(state, id)).length
  if (out === 0 || isMinded(state)) return null
  const isLeft =
    out === state.players.length || state.step - aloneSince >= VOTE.bears
  return { since: aloneSince, isLeft }
}

const start: TownEvent["start"] = (world, state, config) => {
  const today = todayOf(state, config)
  const guest = oneOf(
    ...([state, "vote"] as const),
    freeGuests(state, true).filter(({ checksOut }) => checksOut > today),
  )
  if (!guest || housed(state).length < 2 || !nearFrontDoor(world, config))
    return state
  return told(
    withEvents(withGuest(state, calledUp(world, guest)), {
      vote: { who: guest.id, does: "comes", since: state.step },
    }),
    "voteHeld",
  )
}

/** The state with a no for an answer: only who had to ask minds. */
const refused = (state: WholeState, who: string): WholeState =>
  told(
    withEvents(
      sentBack(
        minding(state, ({ id }) => id === who),
        [who],
      ),
      {
        vote: undefined,
      },
    ),
    "voteLost",
  )

/** The state with whoever asks a step nearer to the front door, or many. They ask once somebody is in. */
const comingDown = (
  world: World,
  state: WholeState,
  vote: Vote,
  many: number,
  config: Config,
): WholeState => {
  const goal = nearFrontDoor(world, config)
  if (!goal) return state
  let next = state
  for (let i = 0; i < many; i += 1) {
    const at = next.guests.find(({ id }) => id === vote.who)!
    const { who, doors, isThere } = walked(world, next, at, goal, config)
    next = { ...withGuest(next, who), doors }
    if (!isThere) continue
    const asks = { ...vote, does: "asks", since: state.step } as const
    return isMinded(state) ? withEvents(next, { vote: asks }) : next
  }
  return next
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const vote = state.town?.events?.vote
  if (!vote) return state
  const { who, does, since, voters } = vote
  const over = withEvents(state, { vote: undefined })
  const now = timeOf(state, config)
  const isLate =
    minutesIntoDay(now, config) >= VOTE.until ||
    dayOf(now, config) > todayOf({ step: since }, config)
  if (!voters && !state.guests.some(({ id }) => id === who)) return over
  if (isLate && voters) {
    const day = todayOf(state, config)
    const earned = withEarned(over, VOTE.pays * voters.length, day)
    return told({ ...over, earned }, "voteKept")
  }
  if (isLate) return sentBack(over, [who])
  if (does === "comes") return comingDown(world, state, vote, many, config)
  const alone = aloneFor(state, vote)
  if (alone?.isLeft)
    return voters
      ? told(
          minding(over, ({ id }) => voters.includes(id)),
          "voteBroken",
        )
      : refused(state, who)
  if (alone?.since === vote.aloneSince) return state
  const { aloneSince: _, ...minded } = vote
  void _
  return withEvents(state, {
    vote: { ...minded, ...(alone && { aloneSince: alone.since }) },
  })
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const vote = town?.events?.vote
  const guest = guests.find(({ id }) => id === vote?.who)
  if (vote?.does !== "asks" || !guest) return []
  const { id: who, place } = guest
  return [{ who, place, line: "voteAsks", isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const vote = state.town?.events?.vote
  if (line !== "voteAsks" || vote?.does !== "asks") return state
  const { who } = vote
  return withEvents(sentBack(state, [who]), {
    vote: { who, does: "trusts", since: state.step, voters: housed(state) },
  })
}

const walkedOff: TownEvent["walkedOff"] = (_, state, { line }) => {
  const vote = state.town?.events?.vote
  return line === "voteAsks" && vote?.does === "asks"
    ? refused(state, vote.who)
    : state
}

export const vote: TownEvent = {
  id: "vote",
  // They have seen one go out by then.
  fromDay: 2,
  comes: VOTE.comes,
  ...{ start, step, talkers, heardOut, walkedOff },
}
