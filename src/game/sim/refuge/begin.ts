import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { TILE } from "@/src/outside/town/sim/place"
import { asked } from "@/src/shared/sim/weather"
import { POSTS } from "./people"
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

/** The diner with nobody in it but its people and the players. */
export const atHome = (
  seed: number,
  players: readonly string[],
  step: number,
  at: Readonly<{ x: number; y: number }>,
): Yard => ({
  ...{ arena: "street", map: "refuge", seed: seed >>> 0 },
  phase: { kind: "fight", since: step },
  ...{ wave: 0, come: 0, many: 1, burst: 0 },
  fighters: Object.fromEntries(
    players.map((id) => [
      id,
      freshFighter({ x: Math.round(at.x * TILE), y: Math.round(at.y * TILE) }),
    ]),
  ),
  ...{ foes: {}, shots: {}, spits: {}, puddles: {} },
})

const people = Object.fromEntries(
  PEOPLE.map((who) => {
    const { at, faces } = POSTS[who]
    return [who, { ...at, faces, alive: true, trust: 0, hungry: 0, asked: [] }]
  }),
) as unknown as Refuge["people"]

/** The first afternoon, on which nobody has anything. */
export const beginRefuge = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): RefugeState => ({
  step: 0,
  players: players.map((id) => ({ id })),
  weather: asked(seed, "rain", 0),
  yard: atHome(seed, players, 0, REFUGE.beside),
  town: { nights: 0, map: "refuge" },
  refuge: {
    ...{ day: 1, phase: "leaving", since: 0, bag: NOTHING, people },
    ...{ ate: true, hand: "bad", machine: "dead", report: [], pack: [] },
  },
})
