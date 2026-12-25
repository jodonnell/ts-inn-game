import type { ChoiceId, LineId } from "./dialogue"
import type { Feud, GameState, Guest } from "./state"

/*
 * What two guests who aren't speaking have players tell the other: see notSpeaking.ts.
 * One player may listen and another pass it on, so nobody is said to carry a message.
 */

/** A message, how the other asks for it, and what can be told them. */
export type Message = Readonly<{
  says: LineId
  asks: LineId
  /** It is this word for word, */
  right: ChoiceId
  /** and these are not quite it. */
  wrong: readonly [ChoiceId, ChoiceId]
}>

/** By turns from the one and the other, and from the start again after the last. */
export const MESSAGES: readonly Message[] = [
  {
    ...{ says: "tellsOfMap", asks: "asksAboutMap" },
    ...{ right: "mapRightWayUp", wrong: ["mapUpsideDown", "cannotReadMaps"] },
  },
  {
    ...{ says: "tellsOfLake", asks: "asksAboutLake" },
    ...{ right: "lakeTwice", wrong: ["lakeAgain", "intoTheLake"] },
  },
  {
    ...{ says: "tellsOfShouting", asks: "asksAboutShouting" },
    ...{ right: "shoutedAtMap", wrong: ["wouldShoutAgain", "shoutedAtYou"] },
  },
  {
    ...{ says: "tellsOfSandwich", asks: "asksAboutSandwich" },
    ...{ right: "sandwichForBoth", wrong: ["ateBothHalves", "owesSandwich"] },
  },
  {
    ...{ says: "tellsOfGettingLost", asks: "asksAboutGettingLost" },
    ...{ right: "lostWithYou", wrong: ["getLost", "lostTheCar"] },
  },
  {
    ...{ says: "tellsOfSeat", asks: "asksAboutSeat" },
    ...{ right: "keptYouSeat", wrong: ["keepsTheSeat", "sitElsewhere"] },
  },
]

/** The message whose turn it is, and who it is from. */
export const messageOf = ({ pair, message }: Feud) => ({
  ...MESSAGES[message % MESSAGES.length],
  from: pair[message % 2],
})

/** Whether a guest can be talked to about it: they sit there, and wait for word. */
export const hasMessages = (
  feud: Feud | null,
  { id, doing }: Pick<Guest, "id" | "doing">,
): feud is Feud => doing === "sitting" && feud?.pair.includes(id) === true

/** What one of them says to a player who talks to them. */
export const messageLineOf = (feud: Feud, guestId: string): LineId => {
  const { says, asks, from } = messageOf(feud)
  // As often as somebody wants to hear it
  if (guestId === from) return says
  return feud.carried ? asks : "wontSpeakFirst"
}

/** What comes of a talk with one of them, as it ends. */
export type MessageOutcome = "tookMessage" | "comesCloser" | "takesOffence"

export const passMessage = <T extends Pick<GameState, "feud">>(
  state: T,
  guestId: string,
  outcome: MessageOutcome,
): T => {
  const { feud } = state
  if (!feud?.pair.includes(guestId)) return state
  const isFrom = messageOf(feud).from === guestId
  if (outcome === "tookMessage")
    return isFrom ? { ...state, feud: { ...feud, carried: true } } : state
  if (isFrom || !feud.carried) return state
  const { carried: _, ...others } = feud
  void _
  const warmth = feud.warmth + (outcome === "comesCloser" ? 1 : -1)
  return { ...state, feud: { ...others, warmth, message: feud.message + 1 } }
}
