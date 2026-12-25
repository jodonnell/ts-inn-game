import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { withEvent, type EventId } from "@/src/sim/onDemand"
import { askedOf } from "@/src/sim/report"
import { tick } from "@/src/sim/tick"
import type { Point } from "@/src/sim/world"
import type { InputSource } from "./controls"
import { createLoop, type LoopTime } from "./loop"
import { createWatchers, type Watchers } from "./watchers"

/** What to draw now: some of the way from one state to the next. */
export type GameFrame = Readonly<{
  previous: GameState
  current: GameState
  /** How far it is from `previous` to `current`, from 0 to 1. */
  alpha: number
  /** The same for this window's own player, if they are ahead of the rest. */
  ownAlpha?: number
  /** What that player walks by themselves, without being put right. */
  ownWay?: Readonly<{ previous: Point; current: Point }>
}>

/** A game to show and hear, wherever its rules run. */
export type Game = Readonly<{
  /** Ask for it whenever the screen is drawn. */
  getFrame: () => GameFrame
  /**
   * Gives the state as it is at once, and then every new one, in order. Watch
   * before the game starts to be given a new game's first state, as the bell
   * rings right after it: see `sceneRings`. Returns a function that stops
   * watching.
   */
  watch: Watchers<GameState>["watch"]
  /** Runs the game. While the page is hidden, it pauses unless others play too. */
  start: () => void
  stop: () => void
  /**
   * Has something happen at once that otherwise comes by chance: for who works on the
   * game. It is missing where the rules run in another window.
   */
  begin?: (event: EventId) => void
}>

/**
 * How many times as fast the game goes by while its player fast-forwards. The
 * opening scene is skipped instead.
 */
const FAST_FORWARD = 60

type LocalGameOptions = LoopTime &
  Readonly<{
    seed: number
    /** It starts with the opening scene, and not at once with play. */
    scene?: boolean
    /** A saved game to go on with, instead of a new one. */
    from?: GameState
    /** It goes on while the page is hidden, as somebody else plays in it too. */
    keepsGoing?: boolean
    /** Where each player's input comes from, by player id. */
    players: Readonly<Record<string, InputSource>>
  }>

/** A game whose rules run in this window. */
export const createLocalGame = ({
  seed,
  scene,
  from,
  players,
  ...time
}: LocalGameOptions): Game => {
  let current =
    from ?? createGame(innWorld, { seed, scene, players: Object.keys(players) })
  /** Whoever was in a saved game and isn't in this one. Nobody can join it. */
  const gone = Object.fromEntries(
    current.players
      .filter(({ id }) => !Object.hasOwn(players, id))
      .map(({ id }) => [id, { ...NO_INPUT, away: "forGood" as const }]),
  )
  let previous = current
  const watchers = createWatchers(() => current)
  const sources = Object.values(players)

  /** Only alone: a friend's window couldn't keep up with a faster game. */
  const isFast = () => sources.length === 1 && sources[0].isFastForward?.()
  /** The opening scene is to be skipped in the next step. */
  let skipsScene = false
  const letGo = () => sources.forEach((source) => source.release())

  const loop = createLoop({
    ...time,
    speed: () => (isFast() ? FAST_FORWARD : 1),
    onRun: letGo,
    onFrame() {
      sources.forEach((source) => source.update())
      if (current.playFrom !== null || !isFast()) return
      skipsScene = true
      // Or play would race off at once, for as long as the key is still down.
      letGo()
    },
    step() {
      const taken = Object.fromEntries(
        Object.entries(players).map(([id, source]) => [
          id,
          {
            ...source.takeInput(askedOf(innWorld, current, id)),
            ...(skipsScene && { interactPressed: true }),
          },
        ]),
      )
      skipsScene = false
      previous = current
      current = tick(innWorld, current, { ...gone, ...taken })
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
    begin(event) {
      current = withEvent(innWorld, current, event)
    },
  }
}
