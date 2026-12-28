export type { Street } from "@/src/outside/town/sim/stepStreet"
import type { Inputs } from "@/src/shared/sim/input"
import type { WareId } from "@/src/outside/town/sim/gives"
import { TILE, type Spot, type TownMap } from "@/src/outside/town/sim/place"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Night } from "@/src/outside/town/sim/state"
import {
  beginStreet,
  stepStreet,
  type Street,
} from "@/src/outside/town/sim/stepStreet"
import type { Fighter, Foe } from "@/src/outside/combat/sim/yard/state"

/* A field with the inn's door at its west end, to try the rules of the street in. */

export const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })

const crate = (id: string, x: number, always?: Spot["always"]): Spot => ({
  ...{ ...at(x, 10), width: TILE, height: TILE, id, kind: "crate", worth: 1 },
  ...(always && { always }),
})

export const FIELD: TownMap = {
  size: { width: 60 * TILE, height: 30 * TILE },
  grounds: [],
  things: [],
  buildings: [],
  spots: [crate("first", 20, "medicine"), crate("second", 24, "flour")],
  dens: [],
  parts: [],
  people: {
    armorer: at(10, 6),
    baker: at(30, 20),
    sally: at(40, 8),
    lyle: at(40, 16),
    auguste: at(40, 24),
    ramona: at(30, 24),
  },
  home: {
    door: { ...at(0, 14), width: 2 * TILE, height: 2 * TILE },
    starts: [at(4, 15), at(4, 17)],
  },
  lamps: [],
}

export const street = (
  players: readonly string[] = ["ann"],
  map: TownMap = FIELD,
  seed = 1,
  owns: readonly WareId[] = [],
): Street =>
  beginStreet(map, {
    ...{ seed, step: 0, places: 8, captive: "baker" },
    players: players.map((id) => ({ id, meals: [] })),
    owns,
  })

export const withFighter = (
  { yard, night }: Street,
  more: Partial<Fighter>,
  id = "ann",
): Street => ({
  night,
  yard: {
    ...yard,
    fighters: { ...yard.fighters, [id]: { ...yard.fighters[id], ...more } },
  },
})

export const withNight = (
  { yard, night }: Street,
  more: Partial<Night>,
): Street => ({ yard, night: { ...night, ...more } })

/** A night on which nobody comes to hunt, for all that needs peace. */
export const unhunted = ({ hunters: _, ...night }: Night): Night => {
  void _
  return night
}

/** With somebody of the street there, who knows of nobody, stays there and looks that way. */
export const withFoe = (
  { yard, night }: Street,
  place: Readonly<{ x: number; y: number }>,
  more: Partial<Foe> = {},
  id = "foe",
): Street => ({
  yard: {
    ...yard,
    foes: {
      ...yard.foes,
      [id]: {
        ...{ kind: "runner", does: "walks", since: 0, way: 0 },
        ...{
          left: 3,
          ready: 0,
          ...place,
          mind: mindAt({ ...place, wanders: 0 }, 0),
        },
        ...more,
      },
    },
  },
  night,
})

/** All the streets of so many steps. The first is after the first step. */
export const played = (
  from: Street,
  steps: number,
  inputs: Inputs | ((street: Street, step: number) => Inputs) = {},
  { map = FIELD, first = 0 } = {},
): Street[] => {
  const all: Street[] = []
  let now = from
  for (let i = 0; i < steps; i += 1) {
    const given = typeof inputs === "function" ? inputs(now, first + i) : inputs
    now = stepStreet(map, now, first + i, given)
    all.push(now)
  }
  return all
}
