import { newcomer, withLuggageOf } from "./arrivals"
import { MASTER_BEDROOM } from "./dialogue"
import { PROOFS } from "./claims"
import { MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { wrongIn } from "./faults"
import { isTaken } from "./freeRooms"
import type { ProofId } from "./guestState"
import { roomsToGiveIn } from "./openRooms"
import { randomBelow } from "@/src/shared/sim/random"
import { isReserved } from "./reserved"
import type { GameState } from "./state"
import { insideFrontDoor } from "./ways"
import type { World } from "./world"

/*
 * On some later days two guests come in together who have both booked the same room, as
 * they say. Each has something to show for it, and one of them is wrong: see claims.ts.
 */

/** The room that both want: one that nobody has, and that is ready if there is any. */
const roomToClaim = (world: World, state: GameState): string | undefined => {
  const free = roomsToGiveIn(world, state).filter(
    (room) =>
      room !== MASTER_BEDROOM &&
      !isTaken(state.guests, room) &&
      !isReserved(world, state, room),
  )
  return free.find((room) => wrongIn(world, state, room) === null) ?? free[0]
}

/** What the two have to show, the one who comes first and the other: one of it holds. */
const drawProofs = (drawnBefore: number) => {
  const all = Object.keys(PROOFS) as ProofId[]
  const [good, bad] = [true, false].map((is) =>
    all.filter((proof) => PROOFS[proof] === is),
  )
  const one = randomBelow(drawnBefore, good.length)
  const other = randomBelow(one.random, bad.length)
  const isFirst = randomBelow(other.random, 2)
  const pair = [good[one.value], bad[other.value]]
  return {
    proofs: isFirst.value === 0 ? pair : pair.toReversed(),
    random: isFirst.random,
  }
}

/**
 * The state at the end of a step, with the two at the end of the street if they are still to
 * come and there is a room for them to want. They come in place of one who was still to on
 * that day. If no room is free until it is late, they don't come.
 */
export const stepClaimants = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { troubles, arrivals } = state
  const { bookedAt, ...rest } = troubles
  const now = timeOf(state, config)
  if (bookedAt === undefined || !world.wayOut) return state
  const { latest } = config.troubles.doubleBooked
  if (now >= troubles.day * MINUTES_PER_DAY + latest)
    return { ...state, troubles: rest }
  const room = roomToClaim(world, state)
  if (room === undefined) return state
  const { proofs, random } = drawProofs(state.random)
  const drawn: GameState = { ...state, random }
  const { wayOut } = world
  // The first is a bit ahead, towards the front door.
  const towards = Math.sign((insideFrontDoor(world) ?? wayOut).x - wayOut.x)
  const ahead = { ...wayOut, x: wayOut.x + towards * 2 * config.unitsPerTile }
  const both = proofs.reduce<GameState>((so, proof, index) => {
    const at = index === 0 ? ahead : wayOut
    // As those are drawn who come during a step
    const during = { ...so, step: so.step - 1 }
    const { guest, random } = newcomer(at, during, config)
    const claims = { room, proof }
    return {
      ...{ ...so, random, guests: [...so.guests, { ...guest, claims }] },
      luggage: withLuggageOf(world, so, guest, config),
      arrivals: { ...so.arrivals, came: so.arrivals.came + 1 },
    }
  }, drawn)
  return {
    ...{ ...both, troubles: rest },
    arrivals: { ...both.arrivals, due: arrivals.due.slice(0, -1) },
  }
}

/** The state from which on the two come, as soon as a room is free. */
export const bringClaimants = (
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  troubles: { ...state.troubles, bookedAt: Math.floor(timeOf(state, config)) },
})
