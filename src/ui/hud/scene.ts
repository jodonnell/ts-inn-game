import type { Config } from "@/src/sim/config"
import { sceneAt, sceneTexts } from "@/src/sim/scene"
import type { GameState, Player } from "@/src/sim/state"
import {
  endingAt,
  isCutToBlack,
  isFrom,
  isLookingOn,
  TITLE,
} from "@/src/sim/ending"
import type { TextId } from "../words"

/**
 * - on: nobody has asked to skip it
 * - waiting: this player has asked, and waits for the others
 * - waitedFor: someone else has asked, and waits for this player
 */
export type SceneHud = "on" | "waiting" | "waitedFor"

export const sceneFor = (
  { players, playFrom }: GameState,
  viewer: Player,
): SceneHud | null => {
  if (playFrom !== null) return null
  if (viewer.skips) return "waiting"
  return players.some(({ skips }) => skips) ? "waitedFor" : "on"
}

/** How long the manager's shout stays, from when it is heard: to read it twice. */
const SHOUT_SECONDS = 2.6

export const isShouting = (state: GameState, config: Config) => {
  const now = sceneAt(state, 0, config)
  if (now?.part === "shout") return true
  // It stays a little into the next part.
  const { steps } = config.scene
  return (
    now?.part === "texts" &&
    now.seconds + steps.shout / config.stepsPerSecond < SHOUT_SECONDS
  )
}

/** The texts of the staff in the order they come. */
const TEXT_IDS: readonly TextId[] = ["sick"]

export type TextsHud = Readonly<{
  /** Those that are there. */
  come: readonly TextId[]
  /** They fade out, as the manager gets up. */
  isLeaving: boolean
}>

/** How long they still are there to fade: a little longer than ui.css takes. */
const LEAVING_SECONDS = 0.35

export const textsFor = (state: GameState, config: Config): TextsHud | null => {
  const now = sceneAt(state, 0, config)
  if (!now) return null
  const isLeaving = now.part === "getUp"
  if (isLeaving && now.seconds > LEAVING_SECONDS) return null
  const at = sceneTexts(config)
  const come = TEXT_IDS.filter((_, i) => at[i] <= state.step)
  return come.length > 0 ? { come, isLeaving } : null
}

/** What is shown over the inn in the ending of the first day: nothing but its title. */
export type EndingHud = Readonly<{
  /** How many words of it have come, or null before the cut to black. */
  title: number | null
}>

export const endingFor = (
  state: GameState,
  config: Config,
): EndingHud | null => {
  if (!isLookingOn(state, config)) return null
  if (!isCutToBlack(state, config)) return { title: null }
  const now = endingAt(state, 0, config)
  return { title: TITLE.filter(({ part }) => isFrom(now, part)).length }
}
