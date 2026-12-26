import { isSearchChoice } from "@/src/sim/town/searching"
import { stateOf } from "@/src/sim/check"
import { DIALOGUE } from "@/src/sim/dialogue"
import type { PlayerInput } from "@/src/sim/input"
import { FIGHTING } from "@/src/sim/yard/input"
import { isPageChoice } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { changed, type Change } from "./changes"
import { isToken } from "./rooms"

/*
 * What players' windows send each other once they have said hello: see hello.ts.
 * Whatever comes is checked here. What isn't as it should be is no message.
 */

/** Which of the other window's inputs have had their effect on a state. */
export type Used = Readonly<{
  /** The number of the last one, or 0 before the first. */
  input: number
  /**
   * For how many steps its player has walked on as in that one, before the
   * inputs for them came: see `goesOn` in src/session/inputQueue.ts.
   */
  ahead: number
}>

/** A state of the game, as the window that runs the rules says it. */
export type Answer = Readonly<{ state: GameState; used: Used }>

/** What the window that runs the rules sends first. */
export type StateMessage = Answer & Readonly<{ kind: "state" }>

/** What it sends from then on: what differs from the last state that it sent. */
export type ChangeMessage = Pick<Answer, "used"> &
  Readonly<{ kind: "change"; change: Change }>

/** What the other one sends, for each of its steps. */
export type InputMessage = Readonly<{
  kind: "input"
  /** Each has a higher number than the one before, from 1. */
  number: number
  input: PlayerInput
}>

/** Asks for a place in a room, as the first thing after hello. */
export type JoinMessage = Readonly<{
  kind: "join"
  /** Gets this window its place back. Nobody else knows it: see rooms.ts. */
  token: string
  name: string
}>

/** Whether whoever joined wants the game to start. */
export type ReadyMessage = Readonly<{ kind: "ready"; isReady: boolean }>

/** How far a game is. With `playFrom`, it gives the time in the inn too. */
export type Moment = Pick<GameState, "step" | "playFrom">

/** The day that a new game begins on, counted from Friday: that one, or Saturday. */
export type BeginsOn = 0 | 1

/** How it is in the room, for whoever joined, from its host. */
export type Room = Readonly<{
  /** The host's. Names are empty for those who gave none. */
  name: string
  isReady: boolean
  areYouReady: boolean
  /** An id of the game from its start, also where it is gone on with. */
  game: string
  at: Moment
  /** It is missing for a game that is gone on with. */
  begins?: BeginsOn
  /** It is only to try something out, and nobody saves it. */
  isTrial?: true
}>
export type RoomMessage = Room & Readonly<{ kind: "room" }>

const fieldsOf = (message: unknown, kind: string) => {
  const fields = (message ?? {}) as Readonly<Record<string, unknown>>
  return fields.kind === kind ? fields : null
}

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0

/**
 * The state in a message and the inputs it has used, or null if it holds none
 * that the inn could have.
 */
export const stateIn = (message: unknown): Answer | null => {
  const fields = fieldsOf(message, "state")
  const state = stateOf(fields?.state, innWorld)
  const { input, ahead } = (fields?.used ?? {}) as Partial<Used>
  return state && isCount(input) && isCount(ahead)
    ? { state, used: { input, ahead } }
    : null
}

/**
 * Reads the states that come along one link, each whole or as what is new in it.
 * All of a state is checked in either case. The next builds on one that was refused
 * too, as the other window doesn't know that it was.
 */
export const createStateReader = () => {
  let last: unknown
  return (message: unknown): Answer | null => {
    const news = fieldsOf(message, "change")
    const state = news
      ? changed(last, news.change)
      : fieldsOf(message, "state")?.state
    if (state === undefined) return null
    last = state
    return stateIn(news ? { kind: "state", state, used: news.used } : message)
  }
}

/** An answer to a guest, "I'll be right with you", or what closes a page. */
const isChoice = (choice: string) =>
  isPageChoice(innWorld, choice) ||
  choice === "rightWithYou" ||
  isSearchChoice(choice) ||
  Object.values(DIALOGUE).some(({ choices }) =>
    choices.some(({ id }) => id === choice),
  )

/** The input in a message and its number, or null if it holds none. */
export const inputIn = (
  message: unknown,
): Pick<InputMessage, "number" | "input"> | null => {
  const { number, input: sent } = fieldsOf(message, "input") ?? {}
  const read = FIGHTING.read(sent)
  if (!read || !Number.isSafeInteger(number) || Number(number) < 1) return null
  // Only the window that runs the rules fills in for what is late, and for who
  // is away.
  const { isLate: _, away: __, ...input } = read
  void [_, __]
  if (input.choice !== null && !isChoice(input.choice)) return null
  return { number: Number(number), input }
}

/** In characters. */
export const LONGEST_NAME = 20

/**
 * The name in what a player typed or sent, as one line of text that can be
 * shown, or nothing.
 */
export const readName = (sent: unknown): string => {
  if (typeof sent !== "string") return ""
  const shown = sent
    .slice(0, 10 * LONGEST_NAME)
    .replace(/\s+/gu, " ")
    // What can't be seen, or turns the text after it round
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu, "")
    // Accents piled up high
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .trim()
  return [...shown].slice(0, LONGEST_NAME).join("").trim()
}

export const joinIn = (
  message: unknown,
): Pick<JoinMessage, "token" | "name"> | null => {
  const { token, name } = fieldsOf(message, "join") ?? {}
  return isToken(token) ? { token, name: readName(name) } : null
}

export const readyIn = (message: unknown): boolean | null => {
  const { isReady } = fieldsOf(message, "ready") ?? {}
  return typeof isReady === "boolean" ? isReady : null
}

const momentIn = (sent: unknown): Moment | null => {
  const { step, playFrom } = (sent ?? {}) as Partial<Moment>
  if (!isCount(step)) return null
  if (playFrom === null) return { step, playFrom }
  return isCount(playFrom) && playFrom <= step ? { step, playFrom } : null
}

const isDay = (value: unknown): value is BeginsOn | undefined =>
  value === undefined || value === 0 || value === 1

export const roomIn = (message: unknown): Room | null => {
  const fields = fieldsOf(message, "room") ?? {}
  const { name, isReady, areYouReady, game, begins, isTrial } = fields
  const at = momentIn(fields.at)
  return typeof isReady === "boolean" &&
    typeof areYouReady === "boolean" &&
    isToken(game) &&
    isDay(begins) &&
    (isTrial === undefined || isTrial === true) &&
    at
    ? {
        ...{ name: readName(name), isReady, areYouReady, game, at },
        ...(begins !== undefined && { begins }),
        ...(isTrial && { isTrial }),
      }
    : null
}
