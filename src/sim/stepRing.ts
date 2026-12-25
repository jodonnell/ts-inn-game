import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { workAfter } from "./jobs"
import { canShoutFromRoom } from "./outage"
import { basinOf, RING_JOB } from "./ring"
import { shared, withChanged } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest, Ring } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * What becomes of a ring that went down a drain, step by step: see ring.ts.
 */

/** What its guest cries, one after the other, for as long as it is down there. */
const CRIES = [
  ...(["ringWentDown", "needsPlunger", "thirtyYears"] as const),
] as const satisfies readonly LineId[]
/** All that they say of it. */
export const RING_LINES: readonly LineId[] = [
  ...CRIES,
  ...(["thereItIs", "getsRingBack", "ringIsGone"] as const),
]

type Around = Pick<GameState, "step" | "players">

/** The guest once they have said this, if they are up in their room. */
const saying = (
  world: World,
  state: Around,
  guest: Guest,
  line: LineId,
  config: Config,
): Guest => {
  // What they said of it before is cut short.
  const { says, ...silent } = guest
  const isOfIt = says !== undefined && RING_LINES.includes(says.line)
  const now = isOfIt ? silent : guest
  return canShoutFromRoom(world, state, now, config)
    ? { ...now, says: { line, since: state.step } }
    : now
}

/** Who can lose one: they are in their room, and have nothing else to do or to ask for. */
const loserIn = (
  world: World,
  state: GameState,
  config: Config,
): Guest | undefined => {
  const today = dayOf(timeOf(state, config), config)
  return state.guests.find(
    (guest) =>
      guest.room !== null &&
      basinOf(world, guest.room) !== undefined &&
      guest.checksOut > today &&
      !guest.ring &&
      !guest.wants &&
      !guest.outing &&
      !guest.shift &&
      guest.seat === undefined &&
      canShoutFromRoom(world, state, guest, config),
  )
}

/** The state once it is time for a ring to go down a drain, and there is one to do so. */
const begin = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "ring" | "guests" | "troubles"> => {
  const { step, guests, troubles } = state
  const none = { ring: null, guests, troubles }
  const { ringAt, ...others } = troubles
  if (ringAt === undefined) return none
  const now = timeOf(state, config)
  const end = troubles.day * MINUTES_PER_DAY + config.ring.until
  if (now < ringAt || now >= end) return none
  const loser = loserIn(world, state, config)
  if (!loser) return none
  return {
    ring: { by: loser.id, since: step, work: 0 },
    guests: withChanged(guests, loser.id, (guest) =>
      saying(world, state, guest, CRIES[0], config),
    ),
    troubles: others,
  }
}

/** The ring after a step in which nobody caught it, given who worked on what. */
const moved = (
  { by, since, work: before, up }: Ring,
  step: number,
  worked: readonly string[],
  { ring: { workSteps, upSteps, slipsTo } }: Config,
): Ring => {
  if (up !== undefined)
    return step < up + upSteps
      ? { by, since, work: before, up }
      : { by, since, work: slipsTo }
  const work = workAfter(worked, RING_JOB, before)
  return work < workSteps
    ? { by, since, work }
    : { by, since, work: 0, up: step }
}

/** The ring at the end of a step, and what its guest makes of it. */
export const stepRing = (
  world: World,
  state: GameState,
  worked: readonly string[],
  config: Config,
): Pick<GameState, "ring" | "guests" | "troubles"> => {
  const { step, ring: before, troubles } = state
  const guests = shared(
    state.guests,
    state.guests.map((guest) => withoutSaid(guest, RING_LINES, step, config)),
  )
  const now = { ...state, guests }
  if (!before) return begin(world, now, config)
  const { by, since } = before
  const guest = guests.find(({ id }) => id === by)
  const ring = moved(before, step, worked, config)
  const isLate = step >= since + stepsIn(config.ring.goneAfter, config)
  const isOver = !guest || !isStayingOn(guest)
  if (isOver || (isLate && ring.up === undefined))
    return {
      ring: null,
      troubles,
      guests: withChanged(guests, by, (each) => ({
        ...saying(world, now, each, "ringIsGone", config),
        ring: "lost" as const,
      })),
    }
  const isNewlyUp = ring.up === step
  const turn = (step - since) / config.ring.criesEvery
  const isToCry = ring.up === undefined && Number.isInteger(turn)
  if (!isNewlyUp && !isToCry) return { ring, guests, troubles }
  const line = isNewlyUp ? "thereItIs" : CRIES[turn % CRIES.length]
  return {
    ring,
    troubles,
    guests: withChanged(guests, by, (each) =>
      saying(world, now, each, line, config),
    ),
  }
}

/** What is left once a player has caught the ring: a guest who has it back, from `step` on. */
export const catchRing = <T extends Pick<GameState, "ring" | "guests">>(
  world: World,
  current: T & Pick<GameState, "players">,
  step: number,
  config: Config,
): T => {
  const { ring, guests, players } = current
  // Another was faster.
  if (ring?.up === undefined) return current
  return {
    ...current,
    ring: null,
    guests: withChanged(guests, ring.by, (guest) => ({
      ...saying(world, { step, players }, guest, "getsRingBack", config),
      ring: "back" as const,
    })),
  }
}
