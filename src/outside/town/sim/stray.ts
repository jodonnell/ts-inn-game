import type { Night } from "./state"

/*
 * A guest of the inn who went for a short walk and sits out there now, near it. They are helped
 * up, and then come along as whoever is freed does. Who has them out here, and what comes of it, is up
 * to the game at the inn. Another comes along from the inn's door to somewhere out there, and
 * stays there.
 */

/** Whoever has been freed out there, or helped up, and goes with one. */
export const followersIn = ({ captive, stray }: Night) =>
  [captive, stray?.isThere ? undefined : stray].filter(
    (each) => each?.does === "follows" || each?.does === "ducks",
  )
