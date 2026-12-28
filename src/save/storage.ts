import type { GameState } from "@/src/sim/state"
import { readSave, writeSave, type ReadSave, type StateOf } from "./format"

/** The browser keeps one game of each, so that neither takes the other's place. */
export type SaveName = "alone" | "together"

/** What this gives, or `otherwise` where the browser doesn't let it be done. */
const attempt = <Result, Otherwise>(
  act: () => Result,
  otherwise: Otherwise,
): Result | Otherwise => {
  try {
    return act()
  } catch {
    return otherwise
  }
}

const getText = (key: string) => window.localStorage.getItem(key)

/** If it throws, what was there before still is. */
const setText = (key: string, text: string) =>
  window.localStorage.setItem(key, text)

/**
 * Keeps a game in this browser. `players` are the ids of those who play it, and `stateOf` is as
 * for a save.
 */
export const createSaves = (
  name: SaveName,
  players: readonly string[],
  stateOf?: StateOf,
) => {
  const key = `inn-game/save/${name}`
  const windowId = Math.random().toString(36).slice(2)
  const fits = ({ players: there }: GameState) =>
    there.length === players.length &&
    there.every(({ id }) => players.includes(id))
  const readText = (text: string): ReadSave => {
    const save = readSave(text, stateOf)
    if (!save.ok) return save
    return fits(save.state) ? save : { ok: false, problem: "damaged" }
  }
  /**
   * What this window read or wrote last, and what the player has given up. Other
   * text than that is from another window, and may be much newer.
   */
  let known: string | null = null
  let givenUp: string | null = null
  /**
   * What this window has kept since it last read. Whatever comes after that is of the same play,
   * also if its steps are counted from the start again, as after an opening.
   */
  let kept: string | null = null
  const isOthers = (text: string | null) => text !== null && text !== known
  return {
    /** Whether a game is one of these players, and so could be kept here. */
    fits,
    /** The game that is kept, or null without any. */
    read(): ReadSave | null {
      known = attempt(() => getText(key), null)
      kept = null
      return known === null ? null : readText(known)
    },
    /** Whether another window has saved since this one last read or saved. */
    isTaken: () => attempt(() => isOthers(getText(key)), false),
    /**
     * The next game may take the place of what was read last, although that can't
     * be read, and is put aside then, or is further on in the same game.
     */
    giveUp() {
      givenUp = known
    },
    /**
     * Keeps this game instead of the one before, but never instead of what can't
     * be read, or what another window has saved. Says whether it is kept. Keeping
     * what was just read makes the game this window's, and ends it in any other.
     * `game` is an id of it, if it has one. A later state of the same game stays,
     * unless it was given up.
     */
    keep: (
      given: GameState,
      game?: string,
      /** Makes it ready to be kept. If it throws, the game isn't kept. */
      prepare: (state: GameState) => GameState = (state) => state,
    ): boolean =>
      attempt(() => {
        const state = prepare(given)
        const text = writeSave(state, { window: windowId, game })
        // Else a mistake in the game would cost the last good save.
        if (!readText(text).ok) return false
        const before = getText(key)
        if (isOthers(before)) return false
        const there = before === null ? null : readText(before)
        if (before !== null && !there?.ok) {
          if (before !== givenUp) return false
          attempt(() => setText(`${key}/unreadable`, before), null)
        }
        // As when a friend goes on with their copy, and this one is further on.
        const isSame = there?.ok && game !== undefined && there.game === game
        const isLater = isSame && there.state.step > state.step
        if (isLater && before !== givenUp && before !== kept) return false
        setText(key, text)
        known = kept = text
        return true
      }, false),
  }
}
