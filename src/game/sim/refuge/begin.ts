import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { POSTS } from "./people"
import { inTown } from "./places"
import { PEOPLE, THINGS, type Bag, type Refuge } from "./state"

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
    return [who, { ...at, faces, alive: true, asked: [], got: [] }]
  }),
) as unknown as Refuge["people"]

/** The first afternoon, on which nobody has anything. */
export const FIRST_DAY: Omit<Refuge, "wishes" | "made"> = {
  ...{ day: 1, phase: "leaving", since: 0, bag: NOTHING },
  ...{ people: PEOPLE_AT_FIRST, ate: true, hand: "bad", machine: "dead" },
  ...{ report: [], pack: [] },
}
