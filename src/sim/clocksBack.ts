import type { Config } from "./config"
import { deal } from "./random"
import type { Guest } from "./state"

/*
 * On one morning now and then the clocks have gone back in the night, and half of the
 * guests don't know: they do everything an hour early, by watches that still say what they
 * said. The clock of the game itself goes on as ever. Only what guests go by is off.
 */

/** By how many minutes the watch of a guest is ahead of the clock. */
export const aheadBy = (
  { hourOff }: Pick<Guest, "hourOff">,
  { troubles }: Config,
): number =>
  hourOff === "unseen" || hourOff === "about" ? troubles.clocks.minutes : 0

/** The guests as such a day begins, of whom half don't know, drawn from those in their rooms. */
export const withHourOff = (
  guests: readonly Guest[],
  drawnBefore: number,
): Readonly<{ guests: readonly Guest[]; random: number }> => {
  const ids = guests.filter(({ plan }) => plan === "stay").map(({ id }) => id)
  const { dealt, random } = deal(ids, Math.ceil(ids.length / 2), drawnBefore)
  return {
    guests: guests.map((guest) =>
      dealt.includes(guest.id) ? { ...guest, hourOff: "unseen" } : guest,
    ),
    random,
  }
}
