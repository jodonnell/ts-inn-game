import { smooth } from "./easing"

/** Rain as hard as this, of 1, falls from a sky that is all grey. */
const OVERCAST = 0.35

/**
 * How far clouds and haze hide the sun, from 0 to 1, in rain so hard: they are there before it is at its
 * hardest, and gone as it ends. Without any rain it is a sunny day.
 */
export const cloudsIn = (rain: number): number => smooth(rain / OVERCAST)
