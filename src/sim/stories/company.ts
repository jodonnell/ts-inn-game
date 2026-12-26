import type { GameState, Guest } from "../state"
import type { CueId } from "./memory"

/*
 * What a story keeps one of its guests at, for the rules of the day of any guest to ask: who
 * expects company stays up in their room until it has been.
 */

type Has = Readonly<{ stories?: GameState["stories"] }>

/** When company comes for one of them, and who that is. */
const EXPECTS: Partial<Record<NonNullable<Guest["named"]>, CueId>> = {
  ...{ smith: "biancaComes", jones: "biancaComes" },
}

const isExpected = ({ named }: Pick<Guest, "named">) =>
  named !== undefined && EXPECTS[named] !== undefined

/** Whether somebody has their company with them, behind a shut door. */
export const hasCompany = (
  { stories }: Has,
  guest: Pick<Guest, "named">,
): boolean =>
  isExpected(guest) &&
  (stories?.cast ?? []).some(
    ({ who, does }) => who === "bianca" && does === "visits",
  )

/** Whether it is him, and he has heard who else is there: see affairEndings.ts. */
const isWarned = ({ stories }: Has, { named }: Pick<Guest, "named">) =>
  named === "jones" &&
  (stories?.beats ?? []).some(
    ({ beat, over, did }) =>
      beat === "affair-3" && !over && did.includes("warned"),
  )

/**
 * Whether somebody stays up in their room for company, who is still to come or to leave, or as
 * they had better not be seen.
 */
export const staysInFor = (
  { stories }: Has,
  guest: Pick<Guest, "named">,
): boolean =>
  isExpected(guest) &&
  (isWarned({ stories }, guest) ||
    (stories?.cues ?? []).some(({ cue }) => cue === EXPECTS[guest.named!]) ||
    (stories?.cast ?? []).some(
      ({ who, does }) => who === "bianca" && does !== "leaves",
    ))
