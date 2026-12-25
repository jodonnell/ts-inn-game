import { isUpset } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { messageOf } from "./messages"
import { hasTimeFor, isFree, latestIn } from "./routine"
import { isSleptIn } from "./morningAfter"
import { seatWith, type Seat } from "./seats"
import { isSaidBy } from "./speech"
import { isTalkedTo } from "./standing"
import type { Feud, GameState, Guest } from "./state"
import { distance, type World } from "./world"

/*
 * Two guests who aren't speaking to each other. They sit as far apart in the lobby as they
 * can, and have players pass on what they have to say: see messages.ts. Word for word it
 * brings them closer, and anything else further apart. It ends as they make up, or have
 * had enough, or as the time is over that both had for it.
 */

/** Whether a guest could go and sit there for that now, or does sit there. */
const mayJoin = (state: GameState, guest: Guest, now: number, config: Config) =>
  (guest.plan === "stay" || (guest.plan === "sit" && !guest.cup)) &&
  (guest.plan === "sit" ||
    guest.doing === "reading" ||
    guest.doing === "working") &&
  guest.shift === undefined &&
  (guest.seat === undefined) === (guest.plan === "stay") &&
  !guest.hungover &&
  !isUpset(guest.doing) &&
  isFree(state, guest, now, config)

/** The state from when on two are to fall out, as soon as two can. */
export const startFeud = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  feudWaits:
    Math.floor(timeOf(state, config)) + config.troubles.notSpeaking.waits,
})

/** The state once two have fallen out, if there are two who can come down. */
const fallOut = (world: World, state: GameState, config: Config): GameState => {
  const { guests } = state
  const { lasts, atLeast } = config.troubles.notSpeaking
  const now = timeOf(state, config)
  const free = world.seats.filter(
    ({ id, down }) =>
      !guests.some(({ seat }) => seat === id) &&
      !isSleptIn(world, state, down, config),
  )
  /** Until when a guest could stay in a seat for it. */
  const untilIn = (guest: Guest, seat: Seat) =>
    Math.floor(Math.min(now + lasts, latestIn(world, guest, seat, now, config)))
  const able = guests
    .filter((guest) => mayJoin(state, guest, now, config))
    .map((guest) => {
      const own = seatWith(world, guest.seat)
      const seats = (own ? [own] : free).filter(
        (seat) =>
          untilIn(guest, seat) >= now + atLeast &&
          (own || hasTimeFor(world, guest, seat, now, config)),
      )
      return { guest, seats }
    })
    .filter(({ seats }) => seats.length > 0)
  const ways = able.flatMap((one, i) =>
    able.slice(i + 1).flatMap((other) =>
      one.seats.flatMap((seat) =>
        other.seats
          .filter(({ id }) => id !== seat.id)
          .map((their) => ({
            pair: [
              { guest: one.guest, seat },
              { guest: other.guest, seat: their },
            ] as const,
            apart: distance(seat.down, their.down),
          })),
      ),
    ),
  )
  const [widest] = ways.toSorted((one, other) => other.apart - one.apart)
  if (!widest) return state
  const { pair } = widest
  return {
    ...state,
    feudWaits: null,
    feud: {
      pair: [pair[0].guest.id, pair[1].guest.id],
      until: Math.min(...pair.map(({ guest, seat }) => untilIn(guest, seat))),
      ...{ warmth: 0, message: 0 },
    },
    guests: guests.map((guest) => {
      const joins = pair.find((each) => each.guest === guest)
      if (!joins || guest.plan === "sit") return guest
      return { ...headOut(guest, "goSit"), seat: joins.seat.id }
    }),
  }
}

/** How it ends for both, if it does now, and what they say to that. */
const endOf = ({ warmth, until }: Feud, now: number, config: Config) => {
  const { closeAt, coldAt } = config.troubles.notSpeaking
  if (warmth >= closeAt)
    return { madePeace: true, lines: ["makesUp", "makesUpToo"] } as const
  return warmth <= coldAt || now >= until
    ? ({
        stillNotSpeaking: true,
        lines: ["hadEnough", "hadEnoughToo"],
      } as const)
    : null
}

/** What each calls over to players while it is their turn. */
const callOf = (feud: Feud, guestId: string): LineId | null => {
  const isFrom = messageOf(feud).from === guestId
  if (feud.carried) return isFrom ? null : "wantsToHear"
  return isFrom ? "wantsMessenger" : null
}

/** The state at the end of a step, in which the two wait for word from each other. */
export const stepFeud = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
  const { feud, feudWaits, step, players, guests } = state
  if (!feud) {
    if (feudWaits === null) return {}
    return timeOf(state, config) < feudWaits
      ? fallOut(world, state, config)
      : { feudWaits: null }
  }
  const two = feud.pair.map((id) => guests.find((guest) => guest.id === id))
  // One of them was called away, or had to go.
  if (two.some((guest) => guest?.seat === undefined))
    return { feud: null, guests }
  const now = timeOf(state, config)
  const isInTalk = feud.pair.some((id) => isTalkedTo(players, id))
  const end = isInTalk ? null : endOf(feud, now, config)
  const { callEvery, staysAfter } = config.troubles.notSpeaking
  const stepOne = (guest: Guest): Guest => {
    const index = feud.pair.indexOf(guest.id)
    if (index < 0) return guest
    const sits = guest.doing === "sitting"
    if (end) {
      const { lines, ...memory } = end
      const line = lines[index]
      return {
        ...{ ...guest, ...memory },
        ...(sits && {
          busyUntil: Math.floor(now) + staysAfter,
          says: { line, since: step },
        }),
      }
    }
    if (!sits) return guest
    // They go up no sooner, however long they had meant to sit there.
    const { says, ...silent } = { ...guest, busyUntil: feud.until + staysAfter }
    if (isTalkedTo(players, guest.id)) return silent
    const line = callOf(feud, guest.id)
    if (says && !isSaidBy(says, step, config)) return { ...silent, says }
    const isDue = !says || step >= says.since + callEvery
    if (line && isDue) return { ...silent, says: { line, since: step } }
    return says && line ? { ...silent, says } : silent
  }
  return { feud: end ? null : feud, guests: guests.map(stepOne) }
}
