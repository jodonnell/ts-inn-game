import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Game } from "./game"

/** How much of the game is lost at most if the browser crashes. */
const SECONDS_APART = 5
const STEPS_APART = SECONDS_APART * CONFIG.stepsPerSecond

type AutosaveOptions = Readonly<{
  game: Pick<Game, "watch">
  /** Whether it goes on from what is saved. If it is missing, it doesn't. */
  isSaved?: boolean
  /** Keeps a game, and says whether it could. */
  keep: (state: GameState) => boolean
  /** Called with whether the game is saved, each time that this changes. */
  onKept: (isKept: boolean) => void
  /** Whether it is only tried out, and is nobody's game to go on with. */
  isTriedOut?: (state: GameState) => boolean
  /** Whether another window has gone on with this game, or begun another. */
  isTaken: () => boolean
  /** Called once that is so, for this game to be ended. */
  onTaken: () => void
}>

/**
 * Saves a game by itself while it is played, and as the page is hidden or
 * closed. A game that stands still isn't saved again.
 */
export const createAutosave = ({
  game,
  isSaved = false,
  keep,
  onKept,
  isTriedOut = () => false,
  isTaken,
  onTaken,
}: AutosaveOptions) => {
  let latest: GameState | null = null
  /** The state that is kept, or that the game started from. */
  let kept: GameState | null = null
  /** The step of the last try, whether it worked or not. */
  let triedAt: number | null = null
  let isKept = isSaved

  const look = () => {
    if (!latest || !isTaken()) return
    // Not in the middle of a step: whoever draws may have asked for it.
    queueMicrotask(() => {
      if (latest) onTaken()
    })
  }
  const save = () => {
    if (!latest || latest === kept) return
    triedAt = latest.step
    const wasKept = isKept
    isKept = keep(latest)
    if (isKept) kept = latest
    else look()
    if (isKept !== wasKept) onKept(isKept)
  }
  const unwatch = game.watch((state) => {
    if (isTriedOut(state)) return
    latest = state
    if (!kept) kept = state
    else if (triedAt === null || state.step >= triedAt + STEPS_APART) save()
  })
  const onVisibility = () => {
    if (document.visibilityState === "hidden") save()
    else look()
  }
  document.addEventListener("visibilitychange", onVisibility)
  window.addEventListener("pagehide", save)
  // It comes from other windows only.
  window.addEventListener("storage", look)

  return {
    /** Saves once more, as the game ends. */
    stop() {
      unwatch()
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", save)
      window.removeEventListener("storage", look)
      save()
      latest = null
    },
  }
}
export type Autosave = ReturnType<typeof createAutosave>
