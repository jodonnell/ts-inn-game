import type { Point } from "@/src/shared/sim/places"
import type { Mind } from "./state"

/*
 * Those who are out there to find somebody. They never doze and are at home nowhere: they
 * go by a rough idea of where somebody is.
 */

/** Somebody who has come there to hunt, and has no idea yet. */
export const huntingAt = ({ x, y }: Point, now: number): Mind => ({
  ...{ x, y, wanders: 0, hunts: true, mood: "hunts", since: now },
})
