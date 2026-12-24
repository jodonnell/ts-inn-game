import { playStepAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isFirstWaiting } from "@/src/sim/firstGuest"
import { moodOf } from "@/src/sim/personalities"
import type { GameState, Guest } from "@/src/sim/state"
import { isNewAtDesk, isTalkedTo } from "@/src/sim/talking"

/**
 * How often a guest who checks out, or is new and asks for a room, has rung the
 * bell so far: as they come to the desk, and again as they are impatient, and then angry.
 */
const ringsOf = (guest: Guest | undefined, config: Config) =>
  guest && (guest.plan === "checkOut" || isNewAtDesk(guest))
    ? { calm: 1, impatient: 2, angry: 3 }[moodOf(guest, config)]
    : 0

/** Whether the first guest has lost patience, with nobody seeing to them. */
const isFirstRinging = ({ guests, players }: GameState, config: Config) =>
  guests.some(
    (guest) =>
      isFirstWaiting(guest) &&
      moodOf(guest, config) !== "calm" &&
      !isTalkedTo(players, guest.id),
  )

/** How often they would have rung by a state, had they done so all along. */
const impatientRings = (state: GameState, { impatientBell }: Config) => {
  const { every, apart } = impatientBell
  const step = playStepAt(state)
  return Math.floor(step / every) + Math.floor((step - apart) / every)
}

/** Whether a guest has rung the bell of the desk from one state to a later one. */
export const isBellRung = (last: GameState, state: GameState, config: Config) =>
  (isFirstRinging(state, config) &&
    impatientRings(state, config) > impatientRings(last, config)) ||
  state.guests.some(
    (guest) =>
      ringsOf(guest, config) >
      ringsOf(
        last.guests.find(({ id }) => id === guest.id),
        config,
      ),
  )
