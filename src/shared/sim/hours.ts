/*
 * What time of the day it is when, in minutes after midnight, for all: for the light of the sky
 * outside, for what is seen of it through the windows of the inn, and for the rules. In between it goes
 * over from one to the next. What each looks like is up to who draws it.
 */

export const HOURS = {
  /** The night is over: it gets lighter from then on, */
  lightens: 2 * 60,
  /** and the first colours are in the sky. */
  dawn: 3 * 60 + 50,
  morning: 6 * 60,
  /** It is as light as it gets, */
  day: 8 * 60,
  /** until then. */
  dims: 17 * 60,
  dusk: 18 * 60 + 50,
  /** It is dark from then on. */
  night: 20 * 60,
} as const
