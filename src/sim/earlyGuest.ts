import { freeByEvening, newcomer } from "./arrivals"
import { dayOf, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { upFromSeat } from "./days"
import type { LineId } from "./dialogue"
import { shared, replaced } from "./shared"
import { withoutSaid } from "./speech"
import { isTalkedTo, isWaitingSeated } from "./standing"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * On some later days somebody comes in hours before anybody has left: see troubles.ts.
 * They ask at the desk like everybody else, but if nobody has a key for them they go and
 * sit in the lobby. There any player can give them the key of a room that is free. After
 * three hours they have had enough of that, and are at the desk like others from then on.
 */

/** What they say with nobody talking to them. */
const LINES = ["dontMindMe"] as const satisfies readonly LineId[]

/**
 * The state with somebody who comes in far too early, at the end of the street. Nobody
 * does if there won't be a room for them all day.
 */
export const bringEarly = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { arrivals, step } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  if (!world.wayOut || freeByEvening(world, state, today, config).length === 0)
    return state
  // As those are drawn who come during a step
  const before = { ...state, step: step - 1 }
  const { guest, random } = newcomer(world.wayOut, before, config)
  const until = Math.floor(now) + config.earlyGuest.stays
  return {
    ...{ ...state, random },
    guests: [...state.guests, { ...guest, early: { until } }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
  }
}

type Around = Pick<GameState, "step" | "playFrom" | "players" | "guests">

/** Somebody at the desk, who sits down once they have stood there for long enough. */
const stand = (
  world: World,
  { guests, step }: Around,
  guest: Guest,
  { earlyGuest }: Config,
): Guest => {
  const { answer, kept = 0, ...others } = guest
  const isAnswered = answer === "given" || answer === "told"
  const stood = isAnswered ? kept : guest.unanswered
  const seat = world.seats.find(
    ({ id }) => !guests.some((each) => each.seat === id),
  )
  if (stood < earlyGuest.standsSteps || !seat) return guest
  const says = { line: "dontMindMe", since: step + 1 } as const
  return { ...others, says, plan: "goSit", seat: seat.id }
}

/** Somebody who has sat there for too long, and gets up to ask at the desk again. */
const haveEnough = (
  { early: _, ...guest }: Guest,
  { longWaitSteps }: Config,
): Guest => {
  void _
  return upFromSeat({ ...guest, waited: longWaitSteps })
}

/** The guests as they begin a step, with who came in far too early. */
export const stepEarly = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  const now = timeAfter(state, config)
  const stepOne = (around: Around, each: Guest): Guest => {
    const { step, players } = around
    if (!each.early || isTalkedTo(players, each.id)) return each
    const guest = withoutSaid(each, LINES, step, config)
    if (guest.plan === "wait") return stand(world, around, guest, config)
    if (!isWaitingSeated(guest)) return guest
    return now >= each.early.until ? haveEnough(guest, config) : guest
  }
  const { guests } = state.guests.reduce<Around>(
    (around, guest) => ({
      ...around,
      guests: replaced(around.guests, guest, stepOne(around, guest)),
    }),
    state,
  )
  return shared(state.guests, guests)
}
