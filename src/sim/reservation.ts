import type { Config } from "./config"
import { roomsToGiveIn, type Givable } from "./openRooms"
import { randomBelow } from "./random"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * A room that somebody has reserved, on some later days: see troubles.ts. Nobody else is
 * offered it or gets its key: see reserved.ts.
 */

/** The room to reserve on a day as it begins: any that is free by its evening, or none. */
export const roomToReserve = (
  world: World,
  state: Pick<GameState, "guests"> & Givable,
  day: number,
  drawnBefore: number,
  config: Config,
): Readonly<{ room: string | null; random: number }> => {
  const { step, guests } = state
  const then = { ...state, step: step + 1 }
  const free = roomsToGiveIn(world, then, config).filter(
    (room) =>
      !guests.some((guest) => guest.room === room && guest.checksOut > day),
  )
  if (free.length === 0) return { room: null, random: drawnBefore }
  const { value, random } = randomBelow(drawnBefore, free.length)
  return { room: free[value], random }
}
