import type { Answer } from "@/src/net/messages"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { askedOf } from "@/src/sim/report"
import { worldOf } from "@/src/sim/wings"
import type { Place } from "@/src/sim/world"
import type { InputSource } from "./controls"
import type { Game } from "./localGame"
import { createLoop, frameTime, type LoopTime } from "./loop"
import { createPrediction, type Sent } from "./prediction"
import { createTimeline } from "./timeline"
import { createWatchers } from "./watchers"
import { foreseenFrame } from "./yard/foresight"

/** After so many steps without a state, the other window is out of touch. */
const LOST_STEPS = CONFIG.stepsPerSecond

type GuestGameOptions = LoopTime &
  Readonly<{
    /** The first state that came. */
    first: Answer
    playerId: string
    controls: InputSource
    /** Takes what the player does, once for each step, numbered from 1. */
    send: (sent: Sent) => void
    /** Called when the states stop coming, and when they come again. */
    onLost: (isLost: boolean) => void
    stillHere?: Game["stillHere"]
  }>

export type GuestGame = Game &
  Readonly<{
    /** Takes the next state that came. */
    receive: (answer: Answer) => void
    /** Like `watch`, but with this player too where the other window has them. */
    watchHost: Game["watch"]
  }>

/** Puts a player somewhere else in a state. */
const moved = (state: GameState, playerId: string, place: Place): GameState => {
  const players = state.players.map((player) =>
    player.id === playerId ? { ...player, place } : player,
  )
  return { ...state, players }
}
type Moved = typeof moved

/** The same, for each picture: it makes no new state while nothing changes. */
const createMover = (): Moved => {
  let before: Parameters<Moved> | null = null
  let result: GameState
  return (...now) => {
    if (!before?.every((each, index) => each === now[index])) {
      result = moved(...now)
    }
    before = now
    return result
  }
}

/**
 * A game whose rules run in another window. It sends what this player does, and
 * shows the states that come back. Only where this player is it works out
 * itself, to show that at once: see prediction.ts.
 */
export const createGuestGame = ({
  first,
  playerId,
  controls,
  send,
  onLost,
  stillHere,
  ...time
}: GuestGameOptions): GuestGame => {
  const timeline = createTimeline(first.state)
  const prediction = createPrediction(innWorld, first, playerId)
  const movePrevious = createMover()
  const moveCurrent = createMover()
  const seen = () => {
    const { yard } = prediction.foreseen().current
    const latest = timeline.latest()
    if (yard) return { ...latest, yard }
    return moved(latest, playerId, prediction.shown().current)
  }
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
      if (isLost) return prediction.step(null)
      const latest = timeline.latest()
      const input = controls.takeInput(
        askedOf(worldOf(innWorld, latest), latest, playerId),
      )
      const sent = { input, number: (lastNumber += 1) }
      send(sent)
      prediction.step(sent)
    },
  })

  return {
    receive(answer) {
      if (!timeline.add(answer.state)) return
      prediction.receive(answer)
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
      const { previous, current, alpha } = timeline.sample(frameTime(time))
      const fight =
        current.yard &&
        foreseenFrame(
          ...([prediction.foreseen(), { previous, current, alpha }] as const),
          ...([playerId, loop.alpha()] as const),
        )
      if (fight) return fight
      const own = prediction.shown()
      return {
        previous: movePrevious(previous, playerId, own.previous),
        current: moveCurrent(current, playerId, own.current),
        alpha,
        ownAlpha: loop.alpha(),
        ownWay: prediction.walked(),
      }
    },
    watch: watchers.watch,
    watchHost: hostWatchers.watch,
    start: loop.start,
    stop: loop.stop,
    stillHere,
  }
}
