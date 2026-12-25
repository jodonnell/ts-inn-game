import { minutesIntoDay, dayOf } from "./clock"
import { cravingAt } from "./coffee"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { tirednessAt } from "./meters"
import { isWorkday } from "./purposes"
import { restlessnessAt } from "./restless"
import type { Guest } from "./state"

/*
 * What guests say in passing that gives players a clue to what they are like, and to
 * what they are here for. Their trait and their reason are secrets, so they never name
 * them. They say it only while it fits: see passingBy.ts.
 */

export const CLUES = {
  /** Up and lively while others are still in bed, or already in it. */
  upEarly: ["lovesMornings", "upForHours"],
  upLate: ["nightIsYoung", "notTiredYet"],
  tired: ["yawns", "nearlyAsleep"],
  hungover: ["headHurts", "isTooBright"],
  offToWork: ["dutyCalls", "mustNotBeLate"],
  backFromWork: ["doneForToday", "putsFeetUp"],
  onVacation: ["muchToSee", "forgetsHome"],
  offToParty: ["dressedToDance", "dontWaitUp"],
  wantsCoffee: ["couldDoWithCoffee", "nobodyBeforeCoffee"],
  /** They have been in their room for too long. */
  cooped: ["hadToGetOut", "stretchesLegs"],
  /** They are a secret reviewer. */
  reviewing: ["mindsNotebook", "asksSpelling"],
} as const satisfies Record<string, readonly LineId[]>
export type ClueId = keyof typeof CLUES

/** Whether what somebody works at is over for the day, and they are on their way back. */
const isBackFromWork = ({ plan, shift }: Guest, now: number) =>
  shift ? plan === "goUp" && now >= shift.until : plan === "comeBack"

/** All that somebody on a walk through the inn could say now that gives a clue. */
export const cluesOf = (
  guest: Guest,
  now: number,
  config: Config,
): readonly LineId[] => {
  const { plan, trait, purpose, hungover, cup, shelters } = guest
  // Who only came in for shelter keeps their secrets.
  if (shelters) return []
  const { earlyUntil, lateFrom, tiredFrom, coopedFrom } = config.clues
  const today = dayOf(now, config)
  const minute = minutesIntoDay(now, config)
  const isOffToParty = purpose === "party" && !hungover && plan === "goOut"
  const isTired =
    !hungover && !isOffToParty && tirednessAt(guest, now, config) >= tiredFrom
  const isLively = !hungover && !isTired
  const isStaying = plan !== "walk" && plan !== "bringKey" && plan !== "leave"
  const works = purpose === "work" && isWorkday(guest, today, config)
  const isLeavingRoom =
    plan === "goOut" || plan === "goSit" || plan === "getCoffee"
  const fits: Readonly<Record<ClueId, boolean>> = {
    upEarly: isLively && trait === "earlyBird" && minute < earlyUntil,
    upLate:
      isLively &&
      (trait === "nightOwl" || trait === "partyAnimal") &&
      minute >= lateFrom,
    tired: isTired,
    hungover: hungover === true,
    offToWork: works && plan === "goOut",
    backFromWork: works && isBackFromWork(guest, now),
    onVacation: purpose === "vacation" && isStaying,
    offToParty: isOffToParty,
    wantsCoffee:
      isStaying &&
      cup === undefined &&
      minute < config.coffee.until &&
      cravingAt(guest, now, config) >= config.coffee.fetchFrom,
    cooped:
      !hungover &&
      isLeavingRoom &&
      restlessnessAt(guest, now, config) >= coopedFrom,
    reviewing: guest.reviews === true,
  }
  return (Object.keys(CLUES) as ClueId[]).flatMap((id) =>
    fits[id] ? CLUES[id] : [],
  )
}
