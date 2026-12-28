import type { SpelledSign } from "@/src/outside/town/render/yardView"
import { smooth } from "@/src/shared/render/easing"
import { OPENING } from "../sim/config"

/*
 * The name of the game is what the sign at the road says. So nothing is written over it: the
 * sign is all dark, spells its word letter by letter, goes out once more, and blazes up.
 */

/** How bright a letter is before all of them are on. */
const ALONE = 0.75
/** Then it stays so bright that the air around it glows. */
const TOGETHER = 1.8
/** How much brighter still it blazes up, and in how many steps that is mostly gone. */
const BLAZE = { more: 1, fades: 9 }
/** With reduced motion it only gets as bright as it will be, in so many steps. */
const RISES = 24

/** How bright each letter is so many steps into the title, and the light that they throw. */
export const revealAt = (steps: number, isCalm: boolean): SpelledSign => {
  const { spells, lights, letters, drops, blazes } = OPENING.title
  const since = steps - blazes
  const isGone = !isCalm && steps >= drops && since < 0
  const all = isCalm
    ? ALONE +
      (TOGETHER - ALONE) * smooth(Math.min(1, Math.max(0, since / RISES)))
    : since < 0
      ? ALONE
      : TOGETHER + BLAZE.more * Math.exp(-since / BLAZE.fades)
  const levels = [...spells].map((_, i) =>
    steps < lights + i * letters || isGone ? 0 : all,
  )
  const sum = levels.reduce((one, other) => one + other, 0)
  return { letters: levels, glow: sum / levels.length }
}
