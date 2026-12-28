import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withCost, withEarned } from "@/src/sim/money"
import { frontDoorOf } from "@/src/sim/ways"
import type { Place, World } from "@/src/sim/world"
import { isOut } from "../people"
import type { WholeState } from "../state"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import { standingRoom } from "./housing"
import { told, walked, withEvents, withGuest } from "./now"
import { STANDS, VOTE } from "./numbers"
import type { TownEvent } from "./townEvent"

/*
 * The guests don't like to be alone at the inn, and have voted that somebody always stays in. One
 * of them stands near the front door to say so. They pay for a promise, and have it back if all
 * who play are out before the late afternoon.
 */

/** Near the front door, but so far from it that E is still for the door there. */
const standFor = (world: World, config: Config): Place | undefined => {
  const door = frontDoorOf(world)
  if (!door) return undefined
  const far = (place: Place) => farBetween(middleOf(door), place)
  return standingRoom(world, config)
    .filter((place) => far(place) >= STANDS.fromDoor * config.unitsPerTile)
    .toSorted((one, other) => far(one) - far(other))
    .at(0)
}

const housed = ({ guests }: WholeState): readonly string[] =>
  guests
    .filter(({ room, plan }) => room !== null && plan !== "leave")
    .map(({ id }) => id)

/** Whether somebody plays, and none of them is in. Whoever is away minds no inn. */
const isLeftAlone = (state: WholeState): boolean =>
  state.players.some(({ id }) => isOut(state, id)) &&
  state.players.every(({ id, away }) => away || isOut(state, id))

const start: TownEvent["start"] = (world, state, config) => {
  const today = todayOf(state, config)
  const guest = oneOf(
    ...([state, "vote"] as const),
    freeGuests(state, true).filter(({ checksOut }) => checksOut > today),
  )
  if (!guest || housed(state).length < 2 || !standFor(world, config))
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

const step: TownEvent["step"] = (world, state, many, config) => {
  const vote = state.town?.events?.vote
  if (!vote) return state
  const { who, does, since, paid } = vote
  const over = withEvents(state, { vote: undefined })
  const now = timeOf(state, config)
  const isLate =
    minutesIntoDay(now, config) >= VOTE.until ||
    dayOf(now, config) > todayOf({ step: since }, config)
  if (paid) {
    if (isLate) return told(over, "voteKept")
    if (!isLeftAlone(state)) return state
    const back = withCost(over, VOTE.pays * paid.length)
    return told(
      minding(back, ({ id }) => paid.includes(id)),
      "voteBroken",
    )
  }
  const guest = state.guests.find(({ id }) => id === who)
  if (!guest) return over
  if (isLate) return sentBack(over, [who])
  if (isLeftAlone(state)) return refused(state, who)
  const goal = standFor(world, config)
  if (does === "asks" || !goal) return state
  let next = state
  for (let i = 0; i < many; i += 1) {
    const at = next.guests.find(({ id }) => id === who)!
    const { who: one, doors, isThere } = walked(world, next, at, goal, config)
    next = { ...withGuest(next, one), doors }
    if (isThere)
      return withEvents(next, {
        vote: { who, does: "asks", since: state.step },
      })
  }
  return next
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const vote = town?.events?.vote
  const guest = guests.find(({ id }) => id === vote?.who)
  if (vote?.does !== "asks" || !guest) return []
  const { id: who, place } = guest
  return [{ who, place, line: "voteAsks", isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }, __, config) => {
  const vote = state.town?.events?.vote
  if (line !== "voteAsks" || vote?.does !== "asks") return state
  const paid = housed(state)
  const day = todayOf(state, config)
  const earned = withEarned(state, VOTE.pays * paid.length, day)
  return withEvents(sentBack({ ...state, earned }, [vote.who]), {
    vote: { who: vote.who, does: "trusts", since: state.step, paid },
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
