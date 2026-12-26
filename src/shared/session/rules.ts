import type { Answer, BeginsOn, Reading } from "@/src/shared/net/messages"
import type { InputKind, Inputs, PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"
import type { AnyState } from "@/src/shared/sim/state"
import type { Asked } from "./devices"

/** What to draw now: some of the way from one state to the next. */
export type GameFrame<State = AnyState> = Readonly<{
  previous: State
  current: State
  /** How far it is from `previous` to `current`, from 0 to 1. */
  alpha: number
  /** The same for this window's own player, if they are ahead of the rest. */
  ownAlpha?: number
  /** What that player walks by themselves, without being put right. */
  ownWay?: Readonly<{ previous: Point; current: Point }>
}>

/** An input that went to the window that runs the rules. */
export type Sent = Readonly<{ input: PlayerInput; number: number }>

/**
 * What a window that doesn't run the rules works out itself of what its player does, to show
 * that at once and not only when it comes back.
 */
export type Foresight<State = AnyState> = Readonly<{
  /** Takes what the player does in this step, or null if nothing is sent. */
  step: (sent: Sent | null) => void
  receive: (answer: Answer<State>) => void
  /** The last state that came, with what is foreseen. */
  seen: (latest: State) => State
  /** The same for what is to be drawn of those that came, so far into the next step. */
  frame: (came: GameFrame<State>, alpha: number) => GameFrame<State>
}>

/**
 * The game that is played, for all that runs, shows and sends one, and knows nothing else
 * of it.
 */
export type Rules<State = AnyState> = Reading<State> &
  Readonly<{
    begin: (
      options: Readonly<{
        seed: number
        players: readonly string[]
        /** It starts with an opening scene, and not at once with play. */
        scene?: boolean
        /** If it is missing, it is the first day. */
        on?: BeginsOn
      }>,
    ) => State
    tick: (state: State, inputs: Inputs) => State
    /** What a player is being told, or null if they are to answer nothing. */
    askedOf: (state: State, playerId: string) => Asked | null
    input: InputKind
    foresee: (first: Answer<State>, playerId: string) => Foresight<State>
  }>
