import { FIRST_DAY } from "../config"
import type { LootId } from "@/src/outside/town/sim/place"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { PaidWith } from "@/src/sim/offers"
import type { WholeState } from "../state"
import type { KeepsakeId, Regular, RegularId } from "./state"

/*
 * Five guests who come back: each for a night at a time, three times, some days apart. Each wants one
 * thing, and remembers whether they got it. All of it is here, as data, and the rules are in visits.ts.
 */

export const REGULAR = {
  visits: 3,
  /** They stay away for so many days at least. */
  apart: 3,
  /** The first comes so many days after the game began, and each other so many later. */
  ...{ first: 3, each: 2 },
  /** Between these they come in, in minutes after midnight. */
  comes: { from: 10 * 60, to: 17 * 60 },
  /** Until then nobody else begins anything whose turn it isn't. */
  turnUntil: 14 * 60,
  /** They sit in the lobby between these, and have something to tell from then on. */
  evening: { from: 18 * 60, to: 20 * 60 + 30 },
  /** Whoever doesn't like to wait waits for so many minutes gladly. */
  waits: 45,
  /** Who came for breakfast stays for so many minutes after guests may help themselves. */
  lingers: 30,
  /** What they add to their bill if they got what they wanted. */
  adds: 15,
} as const

export const REGULARS: Readonly<
  Record<
    RegularId,
    Readonly<{
      /** Which of all looks they have: see lodgers.ts in src/render. */
      look: number
      /**
       * That there is light all night, a proper breakfast, a blanket, that somebody listens to
       * them in the evening, or to have their key soon.
       */
      wants: "light" | "breakfast" | "blanket" | "talk" | "noWaiting"
      /** What they have for a room the first time. After that they pay in money. */
      offers: PaidWith
      /** What they have with them for the inn, if they got it the last time. */
      brings: LootId
      /** What they leave for good. */
      leaves: KeepsakeId
    }>
  >
> = {
  silas: {
    ...{ look: 23, wants: "light", offers: "money" },
    ...{ brings: "littleFuel", leaves: "lighthouse" },
  },
  kevin: {
    ...{ look: 24, wants: "breakfast", offers: "money" },
    ...{ brings: "coffee", leaves: "clock" },
  },
  judith: {
    ...{ look: 25, wants: "blanket", offers: "water" },
    ...{ brings: "water", leaves: "cutting" },
  },
  hugo: {
    ...{ look: 26, wants: "talk", offers: "food" },
    ...{ brings: "food", leaves: "nightLight" },
  },
  stanley: {
    ...{ look: 27, wants: "noWaiting", offers: "tip" },
    ...{ brings: "wine", leaves: "photograph" },
  },
}

export const REGULAR_IDS = Object.keys(REGULARS) as readonly RegularId[]

/** How it stands with one of them, also if they have never been here. */
export const regularIn = (
  { town }: Pick<WholeState, "town">,
  id: RegularId,
): Regular =>
  town?.stories?.regulars?.[id] ?? {
    ...{ visits: 0, does: "away" },
    day:
      FIRST_DAY +
      REGULAR.first +
      REGULAR.each * REGULAR_IDS.indexOf(id) -
      REGULAR.apart,
  }

/** Who of them a guest is, if any. */
export const regularOfGuest = (
  { town }: Pick<WholeState, "town">,
  guest: string,
): RegularId | undefined =>
  REGULAR_IDS.find((id) => town?.stories?.regulars?.[id]?.guest === guest)

export const isEvening = (
  state: Pick<WholeState, "step">,
  config: Config,
): boolean =>
  minutesIntoDay(timeOf(state, config), config) >= REGULAR.evening.from
