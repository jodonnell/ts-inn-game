import type { Config } from "../config"
import type { LaterEvent } from "../pickEvents"
import type { GameState } from "../state"
import type { World } from "../world"
import type { Beat } from "./beats"
import type { BeatId, DeedId } from "./memory"

/** What a beat goes by: the inn as the day begins on which it could come. */
export type Inn = Readonly<{
  world: World
  state: GameState
  day: number
  config: Config
}>

/** A beat that is over, and what was done in it. */
export type StoryStep = readonly [BeatId, ...DeedId[]]

/** A beat of the stories that there are, and how it begins. */
export type StoryBeat = Beat<Inn, BeatId, DeedId> &
  Readonly<{
    /** The state as it begins, at the end of a step. It sees to its own end. */
    start: (world: World, state: GameState, config: Config) => GameState
    /** What a game needs that begins shortly before it, to try it out: see tryOut.ts. */
    tryOut?: Omit<NonNullable<LaterEvent["tryOut"]>, "ways"> &
      Readonly<{
        /** What was done in the beats before it, by all that it can be asked for by. */
        past?: Readonly<Record<string, readonly StoryStep[]>>
      }>
  }>
