import type { GameOptions } from "@/src/sim/createGame"
import type { World } from "@/src/sim/world"
import { bringsSurge, SURGE } from "@/src/shared/sim/surge"
import { STEPS_PER_MINUTE } from "@/src/shared/sim/weather"
import { AIR, withAir } from "./air"
import { afternoonInTown } from "./begin"
import type { WholeState } from "./state"
import { nowOf } from "./weather"

/*
 * Games that begin in a town shortly before something happens to the air, to try that out: see
 * tryOut.ts in events for others of that kind.
 */

/** How long before it they begin. */
// 10 seconds
const BEFORE = 200

export const AIR_TRIALS = ["town-bad-air", "town-no-air", "town-surge"] as const
type AirTrial = (typeof AIR_TRIALS)[number]

/** How good the air is as each begins, with nothing in the generator. */
const BEGINS: Readonly<Record<Exclude<AirTrial, "town-surge">, number>> = {
  "town-bad-air": AIR.badBelow + BEFORE,
  "town-no-air": BEFORE,
}
/** What there is to do something about it, and for some of it to be taken. */
const HAS = { fuel: 2, food: 4, water: 4 } as const

/** With a filter for the mask, before the first one is told of, and enough in the tank. */
const beforeSurge = (state: WholeState): WholeState => {
  const town = state.town!
  const at = nowOf(state) + (BEFORE + SURGE.warns) / STEPS_PER_MINUTE
  return {
    ...state,
    town: { ...town, owns: [...new Set([...town.owns, "filter" as const])] },
    weather: bringsSurge(state.weather!, Math.ceil(at)),
  }
}

export const airInTown = (
  world: World,
  { event, ...options }: GameOptions & Readonly<{ event: AirTrial }>,
): WholeState => {
  const state = afternoonInTown(world, { ...options, hasKitchen: true })
  const town = state.town!
  if (event === "town-surge") return beforeSurge(state)
  const stock = { ...town.stock, ...HAS }
  return withAir({ ...state, town: { ...town, tank: 0, stock } }, BEGINS[event])
}
