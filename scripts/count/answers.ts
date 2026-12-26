import { isTrueProof } from "@/src/sim/claims"
import { IT_IS } from "@/src/sim/otherLobby"
import { QUESTIONS } from "@/src/sim/plumberTalk"
import type { GameState, Player } from "@/src/sim/state"

/*
 * What somebody says who listens to what they are told, where the first answer isn't the best
 * one. What rooms are offered is up to the bot.
 */

/** The answers that are right whenever there are any of them. */
const RIGHT = [
  ...(["giveBooked", "roomIsReady", "keepRoom", "rightAway"] as const),
  ...(["showProof", "whatDoYouSee", "mayShower"] as const),
  // To each of the two who don't speak to each other, from the other
  ...(["mapRightWayUp", "lakeTwice", "shoutedAtMap"] as const),
  ...(["sandwichForBoth", "lostWithYou", "keptYouSeat"] as const),
] as const

export const rightAnswer = (
  state: GameState,
  { talk }: Player,
  choices: readonly string[],
  /** What has been asked in this conversation before. */
  asked: ReadonlySet<string>,
): string | undefined => {
  const pick = (id: string) => (choices.includes(id) ? id : undefined)
  const guest = state.guests.find(({ id }) => id === talk?.guest)
  if (guest?.claims && pick("notYourRoom"))
    return (
      (isTrueProof(guest.claims.proof) ? pick("roomIsYours") : undefined) ??
      "notYourRoom"
    )
  if (state.otherLobby) {
    const itIs = pick(IT_IS[state.otherLobby.inn])
    if (itIs) return itIs
  }
  const plumber = guest?.plumber
  if (plumber) {
    const question = QUESTIONS.find((each) => pick(each) && !asked.has(each))
    if (question) return question
    // By now a fake has fumbled two of them.
    const decides = pick(plumber.isReal ? "letHimWork" : "sendHimOff")
    if (decides) return decides
  }
  // One of each room asks, and the water is enough for a few at once.
  if (pick("mayShower")) {
    const showering = state.guests.filter(
      ({ plan }) => plan === "showers" || plan === "toShower",
    )
    return showering.length < 2 ? "mayShower" : pick("notYet")
  }
  return RIGHT.find((each) => pick(each))
}
