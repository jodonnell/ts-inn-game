import { weekdayOf } from "./clock"
import type { Config, Purpose, PurposeId, TraitId } from "./config"
import { deal, randomBelow } from "@/src/shared/sim/random"
import type { Guest } from "./state"

/*
 * What guests are here for: work, a vacation, to party, or only to rest. It is a
 * secret besides their trait, and what they do follows from both. The numbers of
 * each are in config.ts, and the rules ask here.
 */

/** Who is up late anyway. */
const LATE: readonly TraitId[] = ["nightOwl", "partyAnimal"]

/**
 * What each of these guests is here for, by their traits, drawn for the game. Nobody
 * is here for the same as another before there is somebody for each. To party is
 * one who is up late, if there is one among them.
 */
export const purposesFor = (
  traits: readonly TraitId[],
  drawnBefore: number,
  { purposes: all }: Config,
): Readonly<{ purposes: readonly PurposeId[]; random: number }> => {
  const ids = Object.keys(all) as PurposeId[]
  const { dealt, random: afterDeal } = deal(ids, traits.length, drawnBefore)
  let random = afterDeal
  const purposes = [...dealt]
  for (let first = 0; first < purposes.length; first += ids.length) {
    const round = purposes.slice(first, first + ids.length)
    const party = first + round.indexOf("party")
    const late = round
      .map((_, index) => first + index)
      .filter((index) => LATE.includes(traits[index]))
    if (party < first || late.length === 0 || late.includes(party)) continue
    const drawn = randomBelow(random, late.length)
    random = drawn.random
    const goes = late[drawn.value]
    purposes[party] = purposes[goes]
    purposes[goes] = "party"
  }
  return { purposes, random }
}

type Someone = Pick<Guest, "purpose" | "worksHere">

/** Who works from the lobby, drawn for each who is here for work, for all their stay. */
export const settleWork = (
  guests: readonly Guest[],
  drawnBefore: number,
  { worksHere: { percent } }: Config,
): Readonly<{ guests: readonly Guest[]; random: number }> => {
  let random = drawnBefore
  const settled = guests.map((guest): Guest => {
    if (guest.purpose !== "work") return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent ? { ...guest, worksHere: true } : guest
  })
  return { guests: settled, random }
}

/** Whether somebody goes out in the evening, and not by day. */
export const isHereToParty = ({ purpose }: Pick<Guest, "purpose">): boolean =>
  purpose === "party"

const isWeekend = (day: number) => {
  const weekday = weekdayOf(day)
  return weekday === "saturday" || weekday === "sunday"
}

/** Whether somebody has to get up on a day, counted as the guests' days are. */
export const isWorkday = (
  { purpose }: Someone,
  day: number,
  { purposes }: Config,
): boolean => purposes[purpose].onWeekdays === true && !isWeekend(day)

/**
 * What somebody's outing is like on a day: on a free one, as of who only rests. For
 * who works from the lobby, it is their time down there.
 */
export const outingOn = (
  guest: Someone,
  day: number,
  config: Config,
): Purpose => {
  const { purposes, worksHere } = config
  const own = purposes[guest.purpose]
  if (own.onWeekdays && !isWorkday(guest, day, config)) return purposes.rest
  return guest.worksHere ? worksHere.hours : own
}

/** Whether that is the look of somebody who comes back as themselves, and of nobody else. */
export const comesBack = (
  { look }: Pick<Guest, "look">,
  { arrivals }: Config,
): boolean => look >= arrivals.ofTheirOwn.from && look < arrivals.ofTheirOwn.to
