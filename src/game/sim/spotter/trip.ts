import { goOutside, homeFrom } from "@/src/game/sim/refuge/trip"
import { inTown } from "@/src/game/sim/refuge/places"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { beginDrone } from "./drone"
import { HUNT } from "./numbers"
import type { Hunt, SpotterState } from "./state"

/* The walker's way out of the diner and back: as in the refuge, but into a town that changes. */

/** What there is of a trip before anything has happened on it. */
export const freshHunt = (now: number): Omit<Hunt, "drone"> => ({
  ...{ rang: {}, known: {}, scouts: null, scent: [], trails: null },
  ...{ between: 0, shiftsFrom: now + HUNT.shifts.first },
})

export const goOutThere = (state: SpotterState): SpotterState => {
  const out = goOutside(state)
  const [{ id }] = state.players
  const { yard, town, refuge, hunt, step } = out
  const { hunters: _, cars: __, ...night } = town!.night!
  void [_, __]
  const walker = yard.fighters[id]
  const { hearts, outdoors } = HUNT
  const long = refuge.machine === "dead" ? outdoors.bad : outdoors.clean
  return {
    ...out,
    yard: {
      ...{ ...yard, foes: {} },
      fighters: {
        [id]: { ...walker, hearts, gear: { ...walker.gear!, hearts } },
      },
    },
    town: { ...town!, night: { ...night, outdoors: { [id]: long } } },
    hunt: { ...hunt, ...freshHunt(step) },
  }
}

/** The drone comes home with them, for the pilot to see what becomes of it all. */
export const comeHome = (
  state: SpotterState,
  how: "home" | "fell",
): SpotterState => {
  const home = homeFrom(state, how)
  const drone = beginDrone(inTown(state.yard.map, REFUGE.middle))
  return { ...home, hunt: { ...freshHunt(home.step), drone } }
}
