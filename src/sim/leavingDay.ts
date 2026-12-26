import { weekdayOf } from "./clock"
import type { Config } from "./config"
import type { Guest } from "./state"
import { isStayingOn } from "./stays"

/*
 * Somebody is to check out every day, for there to be money: at least one, and on a Sunday
 * two of a full inn. As somebody moves in, it is known who else leaves when, whichever rooms
 * players have given out. So if too few do on the next day, or on the coming Sunday, they
 * stay until then, rather than for as long as was drawn for them. Nobody is sent off early.
 */

/** Whether somebody stays for as long as they said, or as something that happens needs. */
const isBound = (guest: Guest, { keepsakes }: Config): boolean =>
  !guest.cameLater ||
  guest.named !== undefined ||
  guest.booked !== undefined ||
  guest.reserves !== undefined ||
  guest.bids !== undefined ||
  guest.reviews === true ||
  guest.look === keepsakes.look

const isSunday = (day: number) => weekdayOf(day) === "sunday"

/** The day that a guest leaves on who moves in today, for whom another was drawn. */
export const leavingDayOf = (
  guests: readonly Guest[],
  guest: Guest,
  drawn: number,
  today: number,
  config: Config,
): number => {
  if (isBound(guest, config)) return drawn
  const { arrivals } = config
  const { atLeast, fullFrom, ofFull } = arrivals.leaving
  const others = guests.filter(
    (each) => each.id !== guest.id && isStayingOn(each),
  )
  const isFull = others.length + 1 >= fullFrom
  const isShort = (day: number) =>
    others.filter(({ checksOut }) => checksOut === day).length <
    (isFull && isSunday(day) ? ofFull : atLeast)

  const { nights } = today > 0 ? arrivals.later : arrivals
  const could = Array.from(
    { length: nights.to - nights.from },
    (_, i) => today + nights.from + i,
  )
  const sunday = could.filter(isSunday)
  return [...sunday, today + 1].find(isShort) ?? drawn
}
