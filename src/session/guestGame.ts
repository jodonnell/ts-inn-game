import { CONFIG } from "@/src/sim/config"
import type { PlayerInput } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { lineTo } from "@/src/sim/talking"
import type { InputSource } from "./controls"
import type { Game } from "./localGame"
import { createLoop, type LoopTime } from "./loop"
import { createTimeline } from "./timeline"
import { createWatchers } from "./watchers"

/** After so many steps without a state, the other window is out of touch. */
const LOST_STEPS = CONFIG.stepsPerSecond

type GuestGameOptions = LoopTime &
  Readonly<{
    /** The first state that came. */
    first: GameState
    playerId: string
    controls: InputSource
    /** Takes what the player does, once for each step. */
    send: (input: PlayerInput) => void
    /** Called when the states stop coming, and when they come again. */
    onLost: (isLost: boolean) => void
  }>

export type GuestGame = Game &
  Readonly<{
    /** Takes the next state that came. */
    receive: (state: GameState) => void
  }>

/**
 * A game whose rules run in another window. It sends what this player does, and
 * shows the states that come back.
 */
export const createGuestGame = ({
  first,
  playerId,
  controls,
  send,
  onLost,
  ...time
}: GuestGameOptions): GuestGame => {
  const { now = () => performance.now() } = time
  const timeline = createTimeline(first)
  const watchers = createWatchers(timeline.latest)
  /** This window's own steps since the last state, so a stall here isn't many. */
  let quietSteps = 0
  let isLost = false

  const loop = createLoop({
    ...time,
    onRun: controls.release,
    onFrame: controls.update,
    step() {
      quietSteps += 1
      if (!isLost && quietSteps > LOST_STEPS) {
        isLost = true
        onLost(true)
      }
      if (!isLost) send(controls.takeInput(lineTo(timeline.latest(), playerId)))
    },
  })

  return {
    receive(state) {
      if (!timeline.add(state)) return
      quietSteps = 0
      if (isLost) {
        isLost = false
        // What was pressed meanwhile was for a game that stood still.
        controls.release()
        onLost(false)
      }
      watchers.tell(state)
    },
    getFrame() {
      loop.advance()
      return timeline.sample(now())
    },
    watch: watchers.watch,
    start: loop.start,
    stop: loop.stop,
  }
}
