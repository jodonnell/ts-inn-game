import type { Claims, ProofId } from "./guestState"
import type { LineId } from "./dialogue"
import { withoutBooking } from "./setOff"
import { replaced } from "./shared"
import type { Guest } from "./state"

/*
 * Two guests who have each booked the same room, as both say, and what they have to show
 * for it: see doubleBooked.ts.
 */

/**
 * What they can show, and whether it holds: that of one says this inn, that room and
 * today, however odd it looks, and that of the other only looks fine. Nothing but the
 * words of it tells players which.
 */
export const PROOFS: Readonly<Record<ProofId, boolean>> = {
  ...{ napkin: true, letter: true, postcard: true },
  ...{ otherInn: false, lastYear: false, wetInk: false },
}

export const isTrueProof = (proof: ProofId) => PROOFS[proof]

export type Claimant = Guest & Readonly<{ claims: Claims }>

export const isClaimant = (guest: Guest): guest is Claimant =>
  guest.claims !== undefined

/** All who still want the room that they say they booked. */
export const claimantsOf = (guests: readonly Guest[]): readonly Claimant[] =>
  guests.filter(isClaimant)

/** What they say as they show it. */
export const PROOF_LINES: Readonly<Record<ProofId, LineId>> = {
  ...{ napkin: "proofNapkin", letter: "proofLetter" },
  ...{ postcard: "proofPostcard", otherInn: "proofOtherInn" },
  ...{ lastYear: "proofLastYear", wetInk: "proofWetInk" },
}

/** One who sits down at the desk from now on, until they have a room: see sitIn.ts. */
export const sittingIn = (guest: Claimant): Guest => {
  const { kept: _, promisedKey: __, claims, ...rest } = guest
  void [_, __]
  // They wait to be talked to, rather than speak to all who pass.
  return {
    ...{ ...rest, answer: "told", satIn: true },
    claims: { ...claims, sitsIn: true },
  }
}

/** One who isn't given the room: who is wrong leaves, and who is right doesn't. */
const refused = (guest: Claimant, since: number): Guest =>
  isTrueProof(guest.claims.proof)
    ? sittingIn(guest)
    : {
        ...withoutBooking(guest),
        ...{ plan: "leave", says: { line: "concedes", since } },
      }

/** The other who says that they booked the room of this one, if they are still there. */
const rivalOf = (guests: readonly Guest[], { id, claims }: Claimant) =>
  claimantsOf(guests).find(
    (each) => each.id !== id && each.claims.room === claims.room,
  )

/** The guests once one of the two has the key, or is told to, and what comes of the other. */
export const refuseRival = (
  guests: readonly Guest[],
  winner: Claimant,
  since: number,
): readonly Guest[] => {
  const rival = rivalOf(guests, winner)
  return rival ? replaced(guests, rival, refused(rival, since)) : guests
}

/** The guests after a player has said that the room is this one's: they wait for its key. */
export const ruleFor = (
  guests: readonly Guest[],
  id: string,
  since: number,
): readonly Guest[] => {
  const winner = claimantsOf(guests).find((each) => each.id === id)
  if (!winner) return guests
  const { kept: _, ...rest } = winner
  void _
  const { room, proof } = winner.claims
  const waits: Guest = {
    ...{ ...rest, answer: "given", claims: { room, proof } },
    // So that they don't wait for good, whoever talked to them
    waited: winner.waited ?? 0,
    promisedKey: winner.promisedKey ?? since,
  }
  return replaced(refuseRival(guests, winner, since), winner, waits)
}

/** And after they have said that it isn't: then it is the other's, if they are there. */
export const ruleAgainst = (
  guests: readonly Guest[],
  id: string,
  since: number,
): readonly Guest[] => {
  const loser = claimantsOf(guests).find((each) => each.id === id)
  if (!loser) return guests
  const rival = rivalOf(guests, loser)
  return rival
    ? ruleFor(guests, rival.id, since)
    : replaced(guests, loser, refused(loser, since))
}
