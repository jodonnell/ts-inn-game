import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { isOnPhone } from "./phone"
import { isWithOwner, OWNER, ownerDoes } from "./shoe"
import { shared } from "./shared"
import type { GameState, Phone, Shoe } from "./state"
import { isAsked, withoutTalk } from "./talking"
import type { World } from "./world"

type Changed = Pick<GameState, "shoe" | "phone" | "players">

/** Whether they ring, or are on the phone with somebody. */
const isOnLine = ({ phone, players }: Pick<GameState, "phone" | "players">) =>
  phone.rings?.by === OWNER || players.some(isWithOwner)

/**
 * The call at the end of a step, which began with `before`. It is by the rules of those of
 * guests, see phone.ts, and comes between them, once the line is free.
 */
const stepCall = (
  shoe: Shoe,
  before: GameState,
  state: GameState,
  config: Config,
): Changed => {
  const { step, players } = state
  const { tries, again, until } = config.shoe
  const now = timeOf(state, config)
  const { rings, ...silent }: Phone = state.phone
  const theirs = rings?.by === OWNER ? rings : undefined
  const isOver =
    theirs && step >= theirs.since + stepsIn(config.phone.ringMinutes, config)
  const phone: Phone = isOver ? silent : state.phone
  const line = { players, phone }
  const talk = players.find(isWithOwner)?.talk
  if (talk && isAsked(talk, step, config)) {
    const { ringsAt: _, missed: __, ...rest } = shoe
    void [_, __]
    return { ...line, shoe: { ...rest, told: step } }
  }
  if (isOnLine(line)) return { ...line, shoe }
  // Nobody has heard them out.
  if (isOnLine(before)) {
    const missed = (shoe.missed ?? 0) + 1
    const ringsAt = Math.floor(now) + again
    return missed < tries
      ? { ...line, shoe: { ...shoe, missed, ringsAt } }
      : { ...line, shoe: null }
  }
  const midnight = dayOf(now, config) * MINUTES_PER_DAY
  if (now >= midnight + until) return { ...line, shoe: null }
  const isFree =
    !phone.rings &&
    !players.some(isOnPhone) &&
    !state.guests.some(({ onCall }) => onCall) &&
    !state.guests.some(({ plan }) => plan === "wait")
  return isFree && now >= (shoe.ringsAt ?? 0)
    ? { ...line, shoe, phone: { ...phone, rings: { by: OWNER, since: step } } }
    : { ...line, shoe }
}

/** The players, with whoever gave them no answer off the phone, once they have asked. */
const hungUp = (
  { players, step }: GameState,
  config: Config,
): GameState["players"] => {
  const waits = stepsIn(config.phone.answerWithin, config)
  return shared(
    players,
    players.map((player) =>
      player.talk?.guest === OWNER &&
      player.talk.line === "leftShoe" &&
      isAsked(player.talk, step - waits, config)
        ? withoutTalk(player)
        : player,
    ),
  )
}

/** What of the state has to do with the shoe, at the end of a step. */
export const stepShoe = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): Partial<Changed> => {
  const { shoe } = state
  if (!shoe || !before.shoe) return {}
  const { told } = shoe
  if (told === undefined) return stepCall(shoe, before, state, config)
  const players = hungUp(state, config)
  const { step } = state
  switch (ownerDoes(world, state, config)) {
    case "waits": {
      if (shoe.says) return { players }
      const says = { line: "cameForShoe", since: step } as const
      return { players, shoe: { ...shoe, says } }
    }
    case "isFedUp": {
      const says = { line: "leavesWithoutShoe", since: step } as const
      return { players, shoe: { ...shoe, left: step, says } }
    }
    case "isGone":
      return { players, shoe: null }
    default:
      return { players }
  }
}
