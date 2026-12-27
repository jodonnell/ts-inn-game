import type { Config } from "./config"
import { nearestSays } from "./mouseOut"
import { cutSince, generatorIn, isOutOfFuel, isPulled } from "./power"
import type { GameState } from "./state"
import { middleOf, type World } from "./world"

/*
 * The moment the power goes out: a short scene that nobody can miss. Lightning strikes
 * right outside, the lamps fail one after the other, and then all is black and silent for
 * a moment, until the first guest shouts. It follows from the state's step alone, so it is
 * the same for every player.
 */

/**
 * In seconds from the strike: when lamps go out for good, each with a clunk and the
 * furthest first, until when it is black after the last, and when players say what to do.
 * assets/sfx/power-out.wav has its clunks then too: see scripts/make-power.mjs.
 */
export const BLACKOUT = {
  ...{ clunks: [2, 2.2, 2.4, 2.6], over: 3.5, says: 5 },
} as const

/** How many clunks there have been after so many seconds. */
export const clunksAt = (seconds: number): number =>
  BLACKOUT.clunks.filter((at) => at <= seconds).length

/** Which part of that moment it is, or null if it is over, or the power is on. */
export const blackoutOf = (
  { step, power }: Pick<GameState, "step" | "power">,
  { stepsPerSecond }: Config,
): "failing" | "black" | null => {
  const out = cutSince(power)
  if (out === undefined) return null
  const seconds = (step - out) / stepsPerSecond
  if (seconds >= BLACKOUT.over) return null
  return clunksAt(seconds) < BLACKOUT.clunks.length ? "failing" : "black"
}

/** Whether it has been said by now what is to be done about it, and nobody has done it. */
export const isToBeMended = (
  { step, power }: Pick<GameState, "step" | "power">,
  { stepsPerSecond }: Config,
): boolean => {
  const out = cutSince(power)
  return out !== undefined && step >= out + BLACKOUT.says * stepsPerSecond
}

/** The players at the end of a step: each says once what is to be done about it. */
export const stepBlackout = (
  world: World,
  { step, power, players }: Pick<GameState, "step" | "power" | "players">,
  { stepsPerSecond }: Config,
): GameState["players"] => {
  const out = cutSince(power)
  const { fuseBox } = world
  // Who pulled the fuses knows what is to be done about it.
  if (out === undefined || isPulled({ power }) || !fuseBox) return players
  if (step !== out + BLACKOUT.says * stepsPerSecond) return players
  const generator = isOutOfFuel({ power }) ? generatorIn(world) : null
  if (generator) {
    const at = middleOf(generator.area)
    return players.flatMap((each) =>
      nearestSays([each], at, "theGenerator", step),
    )
  }
  const at = middleOf(fuseBox)
  return players.flatMap((each) => nearestSays([each], at, "theLights", step))
}
