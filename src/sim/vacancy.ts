import type { Config } from "./config"
import { numberIn } from "./random"
import type { GameState } from "./state"

/*
 * The neon sign out front. While it says that there are rooms, people come in from the
 * street to ask for one. Players can switch it off, and then only those still come who have
 * a room reserved or booked, or who want none. Of all others who would have come meanwhile,
 * now and then one is desperate enough to come in and ask all the same. The rest have gone
 * by, and don't come later.
 */

/** Whether whoever comes by without a reservation sees that they can ask for a room. */
export const saysVacancy = ({
  noVacancy,
}: Pick<GameState, "noVacancy">): boolean => !noVacancy

/** Whether whoever comes by comes in, and whether they had to be desperate to. */
export const drawWhoComesIn = (
  { noVacancy, random }: Pick<GameState, "noVacancy" | "random">,
  { arrivals }: Config,
): Readonly<{ comesIn: boolean; desperate: boolean; random: number }> => {
  if (!noVacancy) return { comesIn: true, desperate: false, random }
  const drawn = numberIn({ from: 0, to: 100 }, random)
  const desperate = drawn.value < arrivals.desperatePercent
  return { comesIn: desperate, desperate, random: drawn.random }
}
