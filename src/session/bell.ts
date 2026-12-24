import type { Config } from "@/src/sim/config"
import { moodOf } from "@/src/sim/personalities"
import type { GameState, Guest } from "@/src/sim/state"
import { isNewAtDesk } from "@/src/sim/talking"
import { hasRung } from "@/src/sim/visit"

/**
 * How often a guest who checks out, or is new and asks for a room, has rung the
 * bell so far: as they come to the desk, and again as they are impatient, and then angry.
 */
const ringsOf = (guest: Guest | undefined, config: Config) =>
  guest && (guest.plan === "checkOut" || isNewAtDesk(guest))
    ? { calm: 1, impatient: 2, angry: 3 }[moodOf(guest, config)]
    : 0

/**
 * Whether a guest, or who has reserved a room, has rung the bell of the desk from one
 * state to a later one.
 */
export const isBellRung = (last: GameState, state: GameState, config: Config) =>
  hasRung(last.step, state, config) ||
  state.guests.some(
    (guest) =>
      ringsOf(guest, config) >
      ringsOf(
        last.guests.find(({ id }) => id === guest.id),
        config,
      ),
  )
