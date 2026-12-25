import { playStepAt } from "./clock"
import type { Config } from "./config"
import { isFirstWaiting } from "./firstGuest"
import { moodOf } from "./personalities"
import { ringsBy } from "./ringing"
import type { GameState, Guest } from "./state"
import { visitorRings } from "./visit"
import { isNewAtDesk, isTalkedTo } from "./standing"

/**
 * How often a guest who checks out, or is new and asks for a room, has rung the
 * bell so far: as they come to the desk, and again as they are impatient, and then angry.
 */
const ringsOf = (guest: Guest | undefined, config: Config) => {
  // Of a day indoors: see fedUp.ts.
  if (guest?.plan === "protest") return 1
  return guest && (guest.plan === "checkOut" || isNewAtDesk(guest))
    ? { calm: 1, impatient: 2, angry: 3 }[moodOf(guest, config)]
    : 0
}

/** Whether the first guest has lost patience, with nobody seeing to them. */
const isFirstRinging = ({ guests, players }: GameState, config: Config) =>
  guests.some(
    (guest) =>
      isFirstWaiting(guest) &&
      moodOf(guest, config) !== "calm" &&
      !isTalkedTo(players, guest.id),
  )

/** How often they would have rung by a state, had they done so all along. */
const impatientRings = (state: GameState, { impatientBell }: Config) =>
  ringsBy(playStepAt(state), impatientBell)

/** How often the bell has rung by itself since it stuck. */
const stuckRings = ({ step, bell }: GameState, { stuckBell }: Config) =>
  bell ? ringsBy(step - bell.since, stuckBell.rings) : 0

/**
 * How loud the bell that is stuck rings from one state to a later one, as a share of how
 * loud it is when a guest rings it: 0 if it doesn't, as while somebody holds it still.
 */
export const stuckRingOf = (
  last: GameState,
  state: GameState,
  config: Config,
): number => {
  const isHeld = (state.bell?.work ?? 0) > (last.bell?.work ?? 0)
  const [before, now] = [last, state].map((each) => stuckRings(each, config))
  if (isHeld || now <= before) return 0
  return before === 0 ? 1 : config.stuckBell.softly
}

/**
 * Whether a guest, or who has reserved a room, has rung the bell of the desk from one
 * state to a later one.
 */
export const isBellRung = (last: GameState, state: GameState, config: Config) =>
  visitorRings(state, config) > visitorRings(last, config) ||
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
