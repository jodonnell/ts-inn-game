import type { Arena, ArenaId } from "./arena"
import { arenaOf } from "./arena"
import { TURN } from "./geometry"
import { YARD } from "./numbers"
import type { Fighter, Yard } from "./state"
import type { Point } from "@/src/shared/sim/places"

type Options = Readonly<{
  seed: number
  players: readonly string[]
  /** That of the state it is in. */
  step: number
}>

export const freshFighter = ({ x, y }: Point): Fighter => ({
  ...{ x, y, aim: TURN / 4, way: TURN / 4 },
  ...{ hearts: YARD.fighter.hearts, rested: 0 },
  ...{ rounds: YARD.pistol.rounds, ready: 0, fired: 0 },
})

/** An arena before its first wave, with all players at the gate. */
export const firstYard = (
  arena: ArenaId,
  { seed, players, step }: Options,
  { starts }: Arena = arenaOf(arena),
): Yard => ({
  ...{ arena, seed: seed >>> 0 },
  phase: { kind: "breath", since: step },
  ...{ wave: 0, come: 0, many: players.length, burst: 0 },
  fighters: Object.fromEntries(
    players.map((id, i) => [id, freshFighter(starts[i % starts.length])]),
  ),
  ...{ foes: {}, shots: {}, spits: {}, puddles: {} },
})
