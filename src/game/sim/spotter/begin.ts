import { chance } from "@/src/outside/combat/sim/yard/chance"
import { placesIn } from "@/src/outside/town/sim/gives"
import {
  FIRST_SLOTS,
  SLOTS,
  twistedId,
} from "@/src/outside/town/sim/map/twisted"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { asked } from "@/src/shared/sim/weather"
import { beginDrone } from "./drone"
import { HUNT } from "./numbers"
import { HIDES } from "./places"
import { lyingIn } from "./scouting"
import type { SpotterState } from "./state"

/** So many of these, by chance. */
const drawn = (
  seed: number,
  what: string,
  all: readonly number[],
  many: number,
) => {
  const left = [...all]
  return Array.from({ length: many }, (_, i) => {
    const [one] = left.splice(chance(seed, what, i, left.length), 1)
    return one
  })
}

/** Home is in the middle at first, and all else anywhere. */
const slotsFor = (seed: number) => {
  const [home, ...others] = FIRST_SLOTS
  const rest = Array.from({ length: SLOTS }, (_, i) => i).filter(
    (slot) => slot !== home,
  )
  return [home, ...drawn(seed, "slots", rest, others.length)]
}

/** The first of the players walks, and the other one watches. */
export const beginSpotter = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): SpotterState => {
  const id = twistedId(slotsFor(seed))
  const map = mapOf(id)
  const { yard, night } = beginStreet(map, {
    ...{ step: 0, seed, owns: [], places: placesIn([]) },
    players: [{ id: players[0], meals: [] }],
  })
  const walker = yard.fighters[players[0]]
  const { hearts } = HUNT
  const { hunters: _, cars: __, ...rest } = night
  void [_, __]
  const fighters = {
    [players[0]]: { ...walker, hearts, gear: { ...walker.gear!, hearts } },
  }
  return {
    step: 0,
    players: players.map((each) => ({ id: each })),
    weather: asked(seed, "dry", 0),
    yard: { ...yard, foes: {}, map: id, fighters },
    town: {
      ...{ nights: 1, map: id },
      // It is hurry enough to be hunted: this is more than an hour.
      night: {
        ...rest,
        lies: lyingIn(map, seed),
        outdoors: { [players[0]]: 100_000 },
      },
    },
    hunt: {
      ...{ phase: "out", rang: {}, between: 0 },
      ...{ known: {}, scouts: null, scent: [], trails: null },
      shiftsFrom: HUNT.shifts.first,
      drone: beginDrone(map.home.starts[0]),
      loot: drawn(seed, "lies", [...HIDES.keys()], HUNT.loot),
    },
  }
}
