import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import type { GameOptions } from "@/src/sim/createGame"
import type { World } from "@/src/sim/world"
import { afternoonInTown } from "./begin"
import { FIRST_DAY, TOWN_CONFIG } from "./config"
import { fever } from "./events/fever"
import { withEvents } from "./events/now"
import { FEVER } from "./events/numbers"
import type { WholeState } from "./state"
import { tick } from "./tick"

/*
 * A game that begins some hours before it is too late for who is ill, to try that out. Just
 * before they fall ill one begins as before any other event: see tryOut.ts in events.
 */

/** So many hours before it is too late */
const BEFORE = 4

export const FEVER_LATE = "town-fever-late"

export const lateFever = (world: World, options: GameOptions): WholeState => {
  const until = FIRST_DAY * MINUTES_PER_DAY + FEVER.until
  const afternoon = afternoonInTown(world, options, TOWN_CONFIG, {
    begins: until - BEFORE * 60,
    prepare: (morning) => morning,
  })
  const feverOf = ({ town }: WholeState) => town?.events?.fever
  let state = fever.start(world, afternoon, TOWN_CONFIG)
  while (feverOf(state)?.does === "goes") state = tick(world, state, {})
  const lies = feverOf(state)
  if (!lies || timeOf(state, TOWN_CONFIG) >= until) return state
  // It began the day before, and they have said what they need.
  return withEvents(state, { fever: { ...lies, until, isTold: true } })
}
