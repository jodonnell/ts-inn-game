import type { Answer } from "@/src/shared/net/messages"
import { isNight as isNightAtInn } from "@/src/sim/bedtime"
import { CONFIG } from "@/src/sim/config"
import type { Sent } from "@/src/shared/session/rules"
import {
  NO_INPUT,
  PLAIN_INPUT,
  type InputKind,
  type Inputs,
  type PlayerInput,
} from "@/src/shared/sim/input"
import type { GameState, Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type Place, type Point, type World } from "@/src/sim/world"
import { worldOf } from "@/src/sim/wings"
import { MOST_KEPT } from "@/src/shared/session/inputQueue"

/** Further than this from where they should be, they go there at once. */
const FAR = 2 * CONFIG.unitsPerTile
/** How much of what they are off by is left after each step, */
const LEFT = 0.85
/** and what is too little to be seen. */
const UNSEEN = CONFIG.unitsPerTile / 64
const NONE: Point = { x: 0, y: 0 }

/** What is foreseen by, if there is more to the game than the inn. */
export type PredictionOptions = Readonly<{
  tick: (world: World, state: GameState, inputs: Inputs) => GameState
  input: Pick<InputKind, "goesOn">
  /** Whether they aren't in the inn now, so that nothing of its doors and nights counts. */
  isElsewhere: (state: GameState) => boolean
  /** Whether a night goes by, of which each step runs the rules many times. */
  isNight: (state: GameState) => boolean
}>

const INN: PredictionOptions = {
  ...{ tick, input: PLAIN_INPUT, isElsewhere: () => false },
  isNight: isNightAtInn,
}

export type Prediction = Readonly<{
  /** Takes what the player does in this step, or null if nothing is sent. */
  step: (sent: Sent | null) => void
  receive: (answer: Answer<GameState>) => void
  /** Where the player was shown in the last step, and is in this one. */
  shown: () => Readonly<{ previous: Place; current: Place }>
  /**
   * The same, but only by their own steps: not by what puts them right. So it
   * says which way and how far they walk, and not where they are.
   */
  walked: () => Readonly<{ previous: Point; current: Point }>
  /** All that is foreseen, and the same a step before. */
  foreseen: () => Readonly<{ previous: GameState; current: GameState }>
}>

/**
 * Where a player is whose game runs in another window, without waiting for its
 * answers. It runs the same rules here, from the last state that came, on the
 * inputs that one hasn't used yet. So it is right unless something happened to
 * them on the way. Only the player's place is taken from that.
 */
export const createPrediction = (
  inn: World,
  first: Answer<GameState>,
  playerId: string,
  { tick, input: { goesOn }, isElsewhere, isNight } = INN,
): Prediction => {
  let answer = first
  /** The inn as the last answer has it: see wings.ts. */
  let world = worldOf(inn, first.state)
  /** The last input that the answer has used. */
  let last: PlayerInput = NO_INPUT
  let unused: readonly Sent[] = []
  /** The answer goes on from there further than this window has come. */
  let isAhead = false
  let predicted = first.state
  let stepBefore = first.state
  const playerIn = ({ players }: GameState): Player =>
    players.find(({ id }) => id === playerId)!
  /** How far they are shown from there, after an answer that was another. */
  let off = NONE
  let current = playerIn(predicted).place
  let previous = current
  let way: ReturnType<Prediction["walked"]> = { previous, current }

  /** The doors they went through here, by the input that did it. */
  const doors = new Map<number, Readonly<{ out: string; to: Place }>>()

  /**
   * Once seen to go through a door, they stay there until that input has its
   * answer, or they would go back and forth. But if they can't have been at it,
   * as another input did something else, or the report came, nothing of that
   * is left.
   */
  const stepOnce = (state: GameState, { input, number }: Sent): GameState => {
    stepBefore = state
    if (isElsewhere(state)) return tick(world, state, { [playerId]: input })
    // Nobody walks in a night, of which each step runs the rules many times.
    if (isNight(state)) return state
    const next = tick(world, state, { [playerId]: input })
    const [before, after] = [playerIn(state), playerIn(next)]
    const door = doors.get(number)
    const canGo = before.reads === undefined
    const [out, into] = [before.place, after.place].map((place) =>
      roomAt(world, place),
    )
    if (door && door.out === out && canGo) {
      // A talk that this step started couldn't have; one before goes on.
      const { talk: _, ...rest } = after
      void _
      const talk = before.talk && after.talk && { talk: after.talk }
      const inside = { ...rest, ...talk, place: door.to }
      const players = next.players.map((each) =>
        each === after ? inside : each,
      )
      return { ...next, players }
    }
    doors.delete(number)
    if (out !== into) {
      doors.set(number, { out, to: after.place })
    }
    return next
  }

  /** The state now by the last answer. If that is ahead, there is none yet. */
  const fromAnswer = (): GameState | null => {
    let { ahead } = answer.used
    let { state } = answer
    for (const sent of unused) {
      if (ahead > 0 && goesOn(last, sent.input)) ahead -= 1
      else {
        ahead = 0
        state = stepOnce(state, sent)
      }
    }
    return ahead > 0 ? null : state
  }
  /** Takes over another state, with nothing to be seen of it unless it's far. */
  const correct = () => {
    const state = fromAnswer()
    isAhead = state === null
    if (!state) return
    const { place } = playerIn((predicted = state))
    off = { x: current.x - place.x, y: current.y - place.y }
    const isNear = roomAt(world, place) === roomAt(world, current)
    if (isNear && Math.hypot(off.x, off.y) <= FAR) return
    off = NONE
    previous = current = place
    way = { ...way, previous: way.current }
  }
  /** Brings them nearer to where they should be, around what is in the way. */
  const ease = (place: Place) => {
    const [x, y] = [off.x, off.y].map((each) => Math.round(each * LEFT))
    const room = roomAt(world, place)
    off =
      Math.hypot(x, y) < UNSEEN || room !== roomAt(world, current)
        ? NONE
        : { x, y }
    if (off === NONE) return place
    const at = (way: Point) => ({
      ...{ ...place, x: place.x + way.x, y: place.y + way.y },
    })
    const isFree = (way: Point) =>
      !isStuckIn(world, predicted.doors, at(way), CONFIG)
    off = [off, { x, y: 0 }, { x: 0, y }].find(isFree) ?? NONE
    return at(off)
  }

  return {
    step(sent) {
      const from = playerIn(predicted).place
      if (sent) {
        // With no answer for so long, there is no telling any more.
        unused = [...unused, sent].slice(-MOST_KEPT)
        doors.delete(sent.number - MOST_KEPT)
        predicted = stepOnce(predicted, sent)
      }
      const to = playerIn(predicted).place
      const { x, y } = way.current
      const [out, into] = [from, to].map((place) => roomAt(world, place))
      // Over stairs they walk on, though the next room is elsewhere on the map.
      const over = world.rooms[out].stairs?.find((each) => each.to === into)
      const apart = out === into ? NONE : over?.apart
      const next = apart
        ? { x: x + to.x - from.x - apart.x, y: y + to.y - from.y - apart.y }
        : to
      way = { previous: way.current, current: next }
      previous = current
      current = ease(to)
      if (isAhead) correct()
    },
    receive(next) {
      const { input: number } = next.used
      answer = next
      world = worldOf(inn, next.state)
      last = unused.find((sent) => sent.number === number)?.input ?? last
      unused = unused.filter((sent) => sent.number > number)
      for (const each of doors.keys()) if (each <= number) doors.delete(each)
      correct()
    },
    shown: () => ({ previous, current }),
    walked: () => way,
    foreseen: () => ({ previous: stepBefore, current: predicted }),
  }
}
