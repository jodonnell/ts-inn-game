import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { InputSource } from "./controls"
import { createFixedStepClock } from "./fixedStep"

/** What to draw now: some of the way from one state to the next. */
export type GameFrame = Readonly<{
  previous: GameState
  current: GameState
  /** How far it is from `previous` to `current`, from 0 to 1. */
  alpha: number
}>

/** A game whose rules run on this computer. */
export type LocalGame = Readonly<{
  /** Ask for it whenever the screen is drawn. */
  getFrame: () => GameFrame
  /**
   * Gives the state as it is at once, and then every new one, in order. Watch
   * before the game starts to be given a new game's first state, which the bell
   * needs: see `bellRings`. Returns a function that stops watching.
   */
  watch: (listener: (state: GameState) => void) => () => void
  /** Runs the game, except while the page is hidden. */
  start: () => void
  stop: () => void
}>

type LocalGameOptions = Readonly<{
  seed: number
  /** Everyone who plays on this computer, by player id. */
  players: Readonly<Record<string, InputSource>>
  /** The time in milliseconds. */
  now?: () => number
  /** Calls back before the next drawing. Returns a function that cancels it. */
  scheduleFrame?: (callback: () => void) => () => void
}>

const nextAnimationFrame = (callback: () => void) => {
  const id = requestAnimationFrame(callback)
  return () => cancelAnimationFrame(id)
}

export const createLocalGame = ({
  seed,
  players,
  now = () => performance.now(),
  scheduleFrame = nextAnimationFrame,
}: LocalGameOptions): LocalGame => {
  let current = createGame(innWorld, { seed, players: Object.keys(players) })
  let previous = current
  /** It is missing while the game isn't running. */
  let cancelFrame: (() => void) | null = null
  /** How far drawing had got when the game last stopped running. */
  let stoppedAlpha = 0
  const listeners = new Set<(state: GameState) => void>()
  const sources = Object.values(players)

  const clock = createFixedStepClock(1000 / CONFIG.stepsPerSecond, () => {
    // Someone watching may have stopped it while it was catching up.
    if (!cancelFrame) return
    const lineTo = (id: string) =>
      current.players.find((player) => player.id === id)?.talk?.line ?? null
    const inputs = Object.fromEntries(
      Object.entries(players).map(([id, source]) => [
        id,
        source.takeInput(lineTo(id)),
      ]),
    )
    previous = current
    current = tick(innWorld, current, inputs)
    for (const listener of listeners) {
      try {
        listener(current)
      } catch (error) {
        // It shows up as uncaught, but everyone else still gets the state.
        reportError(error)
      }
    }
  })

  const advance = () => {
    if (!cancelFrame) return
    sources.forEach((source) => source.update())
    clock.advance(now())
  }
  const onFrame = () => {
    const thisFrame = cancelFrame
    try {
      advance()
    } finally {
      // Not if it was stopped, even if it was started again: that has its own.
      if (cancelFrame && cancelFrame === thisFrame) {
        cancelFrame = scheduleFrame(onFrame)
      }
    }
  }
  const run = () => {
    if (cancelFrame) return
    sources.forEach((source) => source.release())
    clock.reset(now(), stoppedAlpha)
    cancelFrame = scheduleFrame(onFrame)
  }
  const pause = () => {
    if (!cancelFrame) return
    stoppedAlpha = clock.alpha(now())
    cancelFrame()
    cancelFrame = null
  }
  const runIfSeen = () =>
    document.visibilityState === "hidden" ? pause() : run()

  return {
    getFrame() {
      // A view may draw before this game's own frame, when a step is due.
      advance()
      const alpha = cancelFrame ? clock.alpha(now()) : stoppedAlpha
      return { previous, current, alpha }
    },
    watch(listener) {
      listeners.add(listener)
      listener(current)
      return () => listeners.delete(listener)
    },
    start() {
      document.addEventListener("visibilitychange", runIfSeen)
      runIfSeen()
    },
    stop() {
      document.removeEventListener("visibilitychange", runIfSeen)
      pause()
    },
  }
}
