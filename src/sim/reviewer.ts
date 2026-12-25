import type { Config } from "./config"
import { isAsleep } from "./beds"
import { shared } from "./shared"
import { isTalkedTo } from "./standing"
import type { GameState, Guest } from "./state"
import { reasonsOf } from "./stays"

/*
 * A secret reviewer, who comes in on some later days as one of the new guests: see
 * troubles.ts and arrivals.ts. Their stay goes as any other does, but what they pay
 * counts far more by how it went: see `amountFor` in money.ts. The notebook under
 * their arm gives them away, what they say in passing (see clues.ts), and that they
 * make a note of whatever bothers them.
 */

/** The state in which the next to come in from the street is a reviewer. */
export const sendReviewer = (state: GameState): GameState => ({
  ...state,
  arrivals: { ...state.arrivals, reviewer: true },
})

/** What makes one of the new guests a reviewer: they stay for a night, and look around. */
export const AS_REVIEWER = {
  ...{ reviews: true, purpose: "rest" },
} as const satisfies Partial<Guest>

/** The guests at the end of a step, of whom a reviewer may say that they make a note. */
export const stepNotes = (
  before: Pick<GameState, "guests">,
  { step, players, guests }: Pick<GameState, "step" | "players" | "guests">,
  config: Config,
): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest) => {
      if (!guest.reviews || guest.says || isAsleep(guest)) return guest
      const was = before.guests.find(({ id }) => id === guest.id)
      if (!was || isTalkedTo(players, guest.id)) return guest
      const known = reasonsOf(was, config)
      const isNew = reasonsOf(guest, config).some(
        (reason) => !known.includes(reason),
      )
      return isNew
        ? { ...guest, says: { line: "notesIt", since: step } }
        : guest
    }),
  )
