import type { Config } from "./config"
import { cutSince } from "./power"
import type { GameState } from "./state"

/*
 * The moment the power goes out: a short scene that nobody can miss. Lightning strikes
 * right outside, the lamps fail one after the other, and then all is black and silent for
 * a moment, until the first guest shouts. It follows from the state's step alone, so it is
 * the same for every player.
 */

/**
 * In seconds from the strike: when lamps go out for good, each with a clunk and the
 * furthest first, and until when it is black after the last.
 * assets/sfx/power-out.wav has its clunks then too: see scripts/make-power.mjs.
 */
export const BLACKOUT = {
  ...{ clunks: [2, 2.2, 2.4, 2.6], over: 3.5 },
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
