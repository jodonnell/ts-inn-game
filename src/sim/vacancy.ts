import type { GameState } from "./state"

/*
 * The neon sign out front. While it says that there are rooms, people come in from the
 * street to ask for one. Players can switch it off, and then only those still come who have
 * a room reserved or booked, or who want none. Who would have come meanwhile has gone by, and
 * doesn't come later.
 */

/** Whether whoever comes by without a reservation sees that they can ask for a room. */
export const saysVacancy = ({
  noVacancy,
}: Pick<GameState, "noVacancy">): boolean => !noVacancy
