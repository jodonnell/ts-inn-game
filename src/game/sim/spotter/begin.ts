import { chance } from "@/src/outside/combat/sim/yard/chance"
import { placesIn } from "@/src/outside/town/sim/gives"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { asked } from "@/src/shared/sim/weather"
import type { Point } from "@/src/shared/sim/places"
import { withHunter } from "./hunter"
import { LAYOUTS, layoutOf } from "./layouts"
import { HUNT } from "./numbers"
import type { SpotterState } from "./state"

/** So many of these, by chance. */
const drawn = (seed: number, all: readonly Point[], many: number) => {
  const left = [...all]
  return Array.from({ length: many }, (_, i) => {
    const [one] = left.splice(chance(seed, "lies", i, left.length), 1)
    return one
  })
}

/** The first of the players walks, and the other one watches. */
export const beginSpotter = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): SpotterState => {
  const layout = chance(seed, "layout", 0, LAYOUTS.length)
  const map = layoutOf(layout)
  const { yard, night } = beginStreet(map, {
    ...{ step: 0, seed, owns: [], places: placesIn([]) },
    players: [{ id: players[0], meals: [] }],
  })
  const { hunters: _, ...rest } = night
  void _
  return {
    step: 0,
    players: players.map((id) => ({ id })),
    weather: asked(seed, "dry", 0),
    yard: withHunter({ ...yard, foes: {} }, map, 0),
    town: {
      ...{ nights: 1, map: "refuge" },
      // It is hurry enough to be hunted.
      night: { ...rest, lies: {}, outdoors: { [players[0]]: 1e9 } },
    },
    hunt: {
      ...{ phase: "out", layout, quietUntil: 0 },
      loot: drawn(seed, map.hides, HUNT.loot),
    },
  }
}
