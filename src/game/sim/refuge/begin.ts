import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { asked } from "@/src/shared/sim/weather"
import { POSTS } from "./people"
import { inTown } from "./places"
import {
  PEOPLE,
  THINGS,
  type Bag,
  type Refuge,
  type RefugeState,
} from "./state"

export const NOTHING = Object.fromEntries(
  THINGS.map((each) => [each, 0]),
) as Bag

/** The diner with nobody in it but its people and the players. `at` is in tiles of the plan. */
export const atHome = <Map extends MapId | undefined>(
  map: Map,
  seed: number,
  players: readonly string[],
  step: number,
  at: Readonly<{ x: number; y: number }>,
): Yard & Readonly<{ map: Map }> => ({
  ...{ arena: "street", map, seed: seed >>> 0 },
  phase: { kind: "fight", since: step },
  ...{ wave: 0, come: 0, many: 1, burst: 0 },
  fighters: Object.fromEntries(
    players.map((id) => [id, freshFighter(inTown(map, at))]),
  ),
  ...{ foes: {}, shots: {}, spits: {}, puddles: {} },
})

/** All of them at what they are at. */
const PEOPLE_AT_FIRST = Object.fromEntries(
  PEOPLE.map((who) => {
    const { at, faces } = POSTS[who]
    return [
      who,
      { ...at, faces, alive: true, trust: 0, hungry: 0, asked: [], got: [] },
    ]
  }),
) as unknown as Refuge["people"]

/** The first afternoon, on which nobody has anything. */
export const FIRST_DAY: Refuge = {
  ...{ day: 1, phase: "leaving", since: 0, bag: NOTHING },
  ...{ people: PEOPLE_AT_FIRST, ate: true, hand: "bad", machine: "dead" },
  ...{ report: [], pack: [] },
}

export const beginRefuge = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): RefugeState => ({
  step: 0,
  players: players.map((id) => ({ id })),
  weather: asked(seed, "rain", 0),
  yard: atHome("refuge", seed, players, 0, REFUGE.beside),
  town: { nights: 0, map: "refuge" },
  refuge: FIRST_DAY,
})
