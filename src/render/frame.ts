import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Point } from "@/src/sim/world"

/** What to draw: some of the way from one state of the game to the next. */
export type Frame = Readonly<{
  previous: GameState
  current: GameState
  /** How far it is from `previous` to `current`, from 0 to 1. */
  alpha: number
  /**
   * The same for the player it is drawn for, if they are ahead of the rest, as
   * in the window of someone who plays in another window's game.
   */
  ownAlpha?: number
  /**
   * What that player walks by themselves, if they are also being put right. It
   * says which way and how far, and not where they are.
   */
  ownWay?: Readonly<{ previous: Point; current: Point }>
}>

/** The picture's time, in seconds. */
export const secondsOf = (
  { current, alpha }: Pick<Frame, "current" | "alpha">,
  { stepsPerSecond }: Config,
) => (current.step + alpha) / stepsPerSecond
