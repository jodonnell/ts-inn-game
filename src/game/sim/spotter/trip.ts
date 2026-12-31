import { hasMade } from "@/src/game/sim/refuge/making"
import { inTown } from "@/src/game/sim/refuge/places"
import { goOutside, homeFrom } from "@/src/game/sim/refuge/trip"
import { kitOf } from "@/src/outside/combat/sim/raid/kit"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Refuge } from "@/src/game/sim/refuge/state"
import { beginDrone } from "./drone"
import { freshLock } from "./lock"
import { HUNT } from "./numbers"
import { asOne, silent, walkerOf, withWalker } from "./seats"
import type { Hunt, SpotterState } from "./state"
import { laidTraps } from "./unseen"
import { laidAnimals, laidParcels } from "./ways"

/* The walker's way out of the diner and back: as in the refuge, but into a town that changes. */

/** What there is of a trip before anything has happened on it. */
export const freshHunt = (now: number): Omit<Hunt, "drone"> => ({
  ...{ rang: {}, known: {}, scouts: null, scent: [], trails: null },
  ...{ between: 0, shiftsFrom: now + HUNT.shifts.first },
  ...{ traps: [], slow: null, slowFrom: now + HUNT.slow.comes },
  ...{ car: null, carFrom: now + HUNT.car.comes, animals: [] },
  ...{ lock: null, smoke: null },
})

/** These are at the desk that the drone is flown from, in the diner. */
export const atDesk = (
  state: SpotterState,
  ...ids: readonly string[]
): SpotterState => {
  const { yard } = state
  const fighters = { ...yard.fighters }
  for (const id of ids) fighters[id] = freshFighter(inTown(yard.map, STATION))
  return { ...state, yard: { ...yard, fighters } }
}

/** The walker with what was made for them. */
const outfittedBy = (walker: Fighter, refuge: Refuge): Fighter => {
  const hearts = HUNT.hearts + Number(hasMade(refuge, "vest"))
  const gear = { ...walker.gear!, hearts }
  const more = refuge.made?.rounds ?? 0
  if (more === 0) return { ...walker, hearts, gear }
  // On top of those that nobody goes out without
  const kit = kitOf(walker)
  const cartridges = kit.cartridges + more
  const found = { ...walker.found, kit: { ...kit, cartridges } }
  return { ...walker, hearts, gear, found }
}

/** This one goes out, and the other one flies. */
export const goOutThere = (before: SpotterState, id: string): SpotterState => {
  const state = withWalker(before, id)
  const out = goOutside(asOne(state, id))
  const { yard, town, refuge, step } = out
  const { hunters: _, cars: __, ...night } = town!.night!
  void [_, __]
  const walker = yard.fighters[id]
  const { outdoors } = HUNT
  const long = refuge.machine === "dead" ? outdoors.bad : outdoors.clean
  return {
    ...{ ...out, players: state.players, own: silent(state.own) },
    yard: {
      ...{ ...yard, foes: {} },
      fighters: { [id]: outfittedBy(walker, refuge) },
    },
    // They have them in their pockets now.
    refuge: {
      ...refuge,
      ...(refuge.made && { made: { ...refuge.made, rounds: 0 } }),
    },
    town: {
      ...town!,
      night: {
        ...{ ...night, outdoors: { [id]: long } },
        drops: laidParcels(yard.seed, step, walker),
      },
    },
    hunt: {
      ...freshHunt(step),
      traps: laidTraps(yard.seed, step, walker),
      animals: laidAnimals(yard.seed, step, walker),
      // Whoever has no pilot would never get in again.
      lock: state.players.length > 1 ? freshLock(yard.seed, step) : null,
      drone: beginDrone(
        mapOf(yard.map).home.starts[0],
        hasMade(refuge, "aerial"),
      ),
    },
  }
}

export const comeHome = (
  state: SpotterState,
  how: "home" | "fell",
): SpotterState => {
  const { players, hunt } = state
  const home = homeFrom(asOne(state, walkerOf(state)), how)
  const { drone } = hunt
  const { made } = home.refuge
  // Whoever falls has nothing left of what they had with them.
  const refuge =
    made && how === "fell"
      ? { ...home.refuge, made: { ...made, smokes: 0 } }
      : home.refuge
  return atDesk(
    {
      ...{ ...home, refuge, players, hunt: { ...freshHunt(home.step), drone } },
      own: Object.fromEntries(players.map(({ id }) => [id, { ate: false }])),
    },
    ...players.slice(1).map(({ id }) => id),
  )
}
