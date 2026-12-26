import type { Answer } from "@/src/shared/net/messages"
import type { InputSource } from "./devices"
import type { Rules, Sent } from "./rules"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { AnyState } from "@/src/shared/sim/state"
import type { Game } from "./localGame"
import { createLoop, frameTime, type LoopTime } from "./loop"
import { createTimeline } from "./timeline"
import { createWatchers } from "./watchers"

/** After so many steps without a state, the other window is out of touch. */
const LOST_STEPS = STEPS_PER_SECOND

type GuestGameOptions<State> = LoopTime &
  Readonly<{
    rules: Pick<Rules<State>, "askedOf" | "foresee">
    /** The first state that came. */
    first: Answer<State>
    playerId: string
    controls: InputSource
    /** Takes what the player does, once for each step, numbered from 1. */
    send: (sent: Sent) => void
    /** Called when the states stop coming, and when they come again. */
    onLost: (isLost: boolean) => void
    stillHere?: Game["stillHere"]
  }>

export type GuestGame<State = AnyState> = Game<State> &
  Readonly<{
    /** Takes the next state that came. */
    receive: (answer: Answer<State>) => void
    /** Like `watch`, but with this player too where the other window has them. */
    watchHost: Game<State>["watch"]
  }>

/**
 * A game whose rules run in another window. It sends what this player does, and
 * shows the states that come back. Only where this player is it works out
 * itself, to show that at once: see `Foresight`.
 */
export const createGuestGame = <State extends AnyState>({
  rules,
  first,
  playerId,
  controls,
  send,
  onLost,
  stillHere,
  ...time
}: GuestGameOptions<State>): GuestGame<State> => {
  const timeline = createTimeline(first.state)
  const foresight = rules.foresee(first, playerId)
  const seen = () => foresight.seen(timeline.latest())
  const watchers = createWatchers(seen)
  const hostWatchers = createWatchers(timeline.latest)
  let lastNumber = 0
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
      if (isLost) return foresight.step(null)
      const input = controls.takeInput(
        rules.askedOf(timeline.latest(), playerId),
      )
      const sent = { input, number: (lastNumber += 1) }
      send(sent)
      foresight.step(sent)
    },
  })

  return {
    receive(answer) {
      if (!timeline.add(answer.state)) return
      foresight.receive(answer)
      quietSteps = 0
      if (isLost) {
        isLost = false
        // What was pressed meanwhile was for a game that stood still.
        controls.release()
        onLost(false)
      }
      watchers.tell(seen())
      hostWatchers.tell(answer.state)
    },
    getFrame() {
      loop.advance()
      return foresight.frame(timeline.sample(frameTime(time)), loop.alpha())
    },
    watch: watchers.watch,
    watchHost: hostWatchers.watch,
    start: loop.start,
    stop: loop.stop,
    stillHere,
  }
}
