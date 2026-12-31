import type { InputSource } from "./devices"
import type { GameFrame, Rules } from "./rules"
import type { AnyState } from "@/src/shared/sim/state"
import { createLoop, type LoopTime } from "./loop"
import { createWatchers, type Watchers } from "./watchers"

/** A game to show and hear, wherever its rules run. */
export type Game<State = AnyState> = Readonly<{
  /** Ask for it whenever the screen is drawn. */
  getFrame: () => GameFrame<State>
  /**
   * Gives the state as it is at once, and then every new one, in order. Watch
   * before the game starts to be given a new game's first state. Returns a
   * function that stops watching.
   */
  watch: Watchers<State>["watch"]
  /** Runs the game. While the page is hidden, it pauses unless others play too. */
  start: () => void
  stop: () => void
  /**
   * Whoever holds this window up for long, as building the town does, calls it now and
   * then meanwhile. Else a friend's window takes this one for gone.
   */
  stillHere?: () => void
}>

type LocalGameOptions<State> = LoopTime &
  Readonly<{
    rules: Pick<Rules<State>, "begin" | "tick">
    seed: number
    /** It goes on while the page is hidden, as somebody else plays in it too. */
    keepsGoing?: boolean
    /** Where each player's input comes from, by player id. */
    players: Readonly<Record<string, InputSource>>
  }>

/** A game whose rules run in this window. */
export const createLocalGame = <State extends AnyState>({
  rules,
  seed,
  players,
  ...time
}: LocalGameOptions<State>): Game<State> => {
  let current = rules.begin({ seed, players: Object.keys(players) })
  let previous = current
  const watchers = createWatchers(() => current)
  const sources = Object.values(players)

  const letGo = () => sources.forEach((source) => source.release())

  const loop = createLoop({
    ...time,
    onRun: letGo,
    onFrame() {
      sources.forEach((source) => source.update())
    },
    step() {
      const taken = Object.fromEntries(
        Object.entries(players).map(([id, source]) => [id, source.takeInput()]),
      )
      previous = current
      current = rules.tick(current, taken)
      watchers.tell(current)
    },
  })

  return {
    getFrame() {
      loop.advance()
      return { previous, current, alpha: loop.alpha() }
    },
    watch: watchers.watch,
    start: loop.start,
    stop: loop.stop,
  }
}
