import {
  levelOf,
  speedWith,
  tornBy,
  tornOf,
} from "@/src/game/sim/refuge/making"
import { inTown } from "@/src/game/sim/refuge/places"
import { goOutside, homeFrom } from "@/src/game/sim/refuge/trip"
import { kitOf } from "@/src/outside/combat/sim/raid/kit"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { blockAt, STATION } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Refuge, Thing } from "@/src/game/sim/refuge/state"
import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import { wantedOf } from "@/src/game/sim/refuge/wishes"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isArm } from "@/src/outside/town/sim/arming"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Night } from "@/src/outside/town/sim/state"
import { middleOf } from "@/src/shared/sim/places"
import { firstCar } from "./car"
import { beginDrone } from "./drone"
import { freshLock } from "./lock"
import { HUNT } from "./numbers"
import { asOne, silent, walkerOf, withWalker } from "./seats"
import type { Hunt, SpotterState } from "./state"
import { laidTraps } from "./unseen"
import { laidAnimals, laidParcels } from "./ways"

/* The walker's way out of the diner and back: as in the refuge, but into a town that changes. */

/** What there is of a trip before anything has happened on it. */
export const freshHunt = (seed: number, now: number): Omit<Hunt, "drone"> => ({
  ...{ rang: {}, known: {}, scouts: null, scent: [], trails: null },
  ...{ between: 0, shiftsFrom: now + HUNT.shifts.first },
  ...{ traps: [], slow: null, slowFrom: now + HUNT.slow.comes },
  ...{ car: null, carFrom: firstCar(seed, now), animals: [] },
  ...{ lock: null, smoke: null, slowShownTo: 0 },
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
  const hearts = HUNT.hearts + levelOf(refuge, "vest") - tornOf(refuge)
  const { speed } = walker.gear!
  const gear = { ...walker.gear!, hearts, speed: speedWith(refuge, speed) }
  const more = refuge.made.rounds
  if (more === 0) return { ...walker, hearts, gear }
  // On top of those that nobody goes out without
  const kit = kitOf(walker)
  const cartridges = kit.cartridges + more
  const found = { ...walker.found, kit: { ...kit, cartridges } }
  return { ...walker, hearts, gear, found }
}

/** Where to look for each, if nothing else in the town is of that. */
const PUTS: Readonly<Partial<Record<Thing, LootId>>> = {
  ...{ food: "tins", medicine: "medicine", battery: "battery" },
  ...{ metal: "metal", fuel: "littleFuel", wood: "wood", treat: "book" },
}

/** With all in it that somebody asked for: in place of what is of no use to anybody. */
const withWanted = (
  lies: Night["lies"],
  { yard, refuge }: Pick<SpotterState, "yard" | "refuge">,
): Night["lies"] => {
  const all: Record<string, readonly (LootId | null)[]> = { ...lies }
  const away = mapOf(yard.map).spots.filter(
    (spot) => all[spot.id] && blockAt(yard.map, middleOf(spot)) !== 0,
  )
  for (const [thing, many] of Object.entries(wantedOf(refuge))) {
    const what = PUTS[thing as Thing]!
    const has = Object.values(all)
      .flat()
      .reduce((sum, each) => {
        const [is, gives] = (each && GOOD_FOR[each]) || []
        return is === thing ? sum + gives! : sum
      }, 0)
    for (let i = has; i < many; i += 1) {
      const junk = away.flatMap(({ id }) =>
        all[id].flatMap((each, at) =>
          each && !GOOD_FOR[each] && !isArm(each) ? [{ id, at }] : [],
        ),
      )
      if (junk.length === 0) break
      const { id, at } =
        junk[chance(yard.seed, `put ${thing} ${i}`, refuge.day, junk.length)]
      all[id] = all[id].with(at, what)
    }
  }
  return all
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
        lies: withWanted(night.lies, { yard, refuge }),
        drops: laidParcels(yard.seed, step, walker),
      },
    },
    hunt: {
      ...freshHunt(yard.seed, step),
      traps: laidTraps(yard.seed, step, walker),
      animals: laidAnimals(yard.seed, step, walker),
      // Whoever has no pilot would never get in again.
      lock:
        state.players.length > 1
          ? freshLock(yard.seed, step, refuge.day)
          : null,
      drone: beginDrone(
        mapOf(yard.map).home.starts[0],
        levelOf(refuge, "aerial"),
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
  const { hearts, gear } = state.yard.fighters[walkerOf(state)]
  const made = tornBy(home.refuge.made, Math.max(0, gear!.hearts - hearts))
  const refuge = {
    ...home.refuge,
    // Whoever falls has nothing left of what they had with them.
    made: how === "fell" ? { ...made, smokes: 0 } : made,
  }
  return atDesk(
    {
      ...{
        ...home,
        refuge,
        players,
        hunt: { ...freshHunt(home.yard.seed, home.step), drone },
      },
      own: Object.fromEntries(players.map(({ id }) => [id, { ate: false }])),
    },
    ...players.slice(1).map(({ id }) => id),
  )
}
