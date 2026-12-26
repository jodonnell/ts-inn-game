import type { Config } from "./config"
import { randomBelow } from "@/src/shared/sim/random"
import type { GameState } from "./state"

/**
 * What somebody looks like who comes in and is no guest: like nobody who is there, unless all
 * looks are taken. It is as good as by chance, as nobody knows the step.
 */
export const freeLook = (
  { guests, step }: Pick<GameState, "guests" | "step">,
  { arrivals: { looks } }: Config,
  /** Those of others who are no guests either. */
  taken: readonly number[] = [],
): number => {
  const all = Array.from({ length: looks }, (_, look) => look)
  const free = all.filter(
    (look) =>
      !taken.includes(look) && guests.every((each) => each.look !== look),
  )
  const from = free.length > 0 ? free : all
  return from[randomBelow(step, from.length).value]
}
