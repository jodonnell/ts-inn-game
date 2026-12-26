import { todayOf } from "../clock"
import type { Config } from "../config"
import { without } from "../loose"
import { thingIdOf } from "../keepsakes"
import { withChanged } from "../shared"
import { isTalkedTo } from "../standing"
import type { GameState, Guest, Player } from "../state"
import type { Answer } from "./answers"
import type { Suitcase } from "./memory"

/*
 * What Ida Thripp left in 1987: a small suitcase, packed for one, for a trip that she never
 * made. Players find it behind a wardrobe, and give it to her, or bring it to the desk, where
 * they can look into it.
 */

/** Who says what is in it, in place of a guest. */
export const CASE = "case"

type Has = Pick<GameState, "stories">

export const SUITCASE = thingIdOf("suitcase")

const withCase = <T extends Has>(state: T, change: Partial<Suitcase>): T =>
  state.stories?.ida
    ? {
        ...state,
        stories: {
          ...state.stories,
          ida: { ...state.stories.ida, ...change },
        },
      }
    : state

/** Whether it is still where she left it. */
export const isBehindWardrobe = (
  { stories, keepsakes }: Pick<GameState, "stories" | "keepsakes">,
  room: string,
): boolean =>
  stories?.ida?.room === room &&
  stories.ida.case === undefined &&
  !Object.hasOwn(keepsakes, SUITCASE)

/** Whether anybody has still to find it, or to give it to her. */
export const isCaseMissing = ({ stories }: Has): boolean =>
  stories?.ida !== undefined && stories.ida.case !== "hers"

/** The state with it at the desk, if somebody has it or it lies about. */
export const keepCase = <T extends Has & Pick<GameState, "keepsakes">>(
  state: T,
): T =>
  Object.hasOwn(state.keepsakes, SUITCASE)
    ? withCase(
        { ...state, keepsakes: without(state.keepsakes, SUITCASE) },
        { case: "desk" },
      )
    : state

/** The state with who has brought it to the desk about to look at it. */
export const lookAtCase = <T extends Pick<GameState, "players">>(
  state: T,
  { id: playerId }: Pick<Player, "id">,
  since: number,
): T => ({
  ...state,
  players: withChanged(state.players, playerId, (player) => ({
    ...player,
    talk: { guest: CASE, line: "caseIsShut" as const, since },
  })),
})

const IS_NOW = {
  ...{ money: "idaPoor", letter: "idaLight" },
} as const satisfies Record<NonNullable<Suitcase["lacks"]>, Guest["named"]>

/** The state in which she has it, wherever it was, and says so from `since`. */
export const giveCase = <
  T extends Has & Pick<GameState, "keepsakes" | "guests">,
>(
  state: T,
  guestId: string,
  since: number,
): T => {
  const lacks = state.stories?.ida?.lacks
  const named = lacks ? IS_NOW[lacks] : "idaPacked"
  const has = {
    ...state,
    keepsakes: Object.hasOwn(state.keepsakes, SUITCASE)
      ? without(state.keepsakes, SUITCASE)
      : state.keepsakes,
    guests: state.guests.map((guest): Guest => {
      if (guest.id !== guestId) return guest
      const { toTell: _, ...her } = guest
      void _
      return { ...her, named, says: { line: "idaGetsCase", since } }
    }),
  }
  return withCase(has, { case: "hers" })
}

/** The state in which she sees it at the desk, once she has a key and nobody looks into it. */
export const stepCaseAtDesk = (
  state: GameState,
  her: Guest | undefined,
): GameState => {
  const { stories, players, step } = state
  if (stories?.ida?.case !== "desk" || !her?.room) return state
  if (isTalkedTo(players, CASE) || isTalkedTo(players, her.id)) return state
  return giveCase(state, her.id, step)
}

/** The state with the day on which she got it, for whatever comes later. */
export const withDayOfCase = (state: GameState, config: Config): GameState => {
  const { ida } = state.stories ?? {}
  return ida?.case === "hers" && ida.on === undefined
    ? withCase(state, { on: todayOf(state, config) })
    : state
}

/** The state after an answer about what is in it, if it was one. */
export const answerInCase = (
  state: GameState,
  { line, choice }: Answer,
  config: Config,
): GameState => {
  if (line !== "caseInside" || state.stories?.ida?.lacks) return state
  if (choice === "binLetter") return withCase(state, { lacks: "letter" })
  if (choice !== "takeMoney") return state
  const { rewards = [], step } = state
  const { money: amount } = config.stories.ida
  const paid = { ...state, rewards: [...rewards, { amount, paidAt: step }] }
  return withCase(paid, { lacks: "money" })
}
