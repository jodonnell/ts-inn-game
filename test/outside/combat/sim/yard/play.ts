import type { FightInput } from "@/src/outside/combat/sim/yard/input"
import { firstYard } from "@/src/outside/combat/sim/yard/create"
import { ARENAS, type Arena } from "@/src/outside/combat/sim/yard/arena"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { stepIn } from "@/src/outside/combat/sim/yard/step"
import { NO_INPUT } from "@/src/shared/sim/input"
import type {
  FightingInputs,
  FightingInput,
} from "@/src/outside/combat/sim/yard/input"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"

/* A yard to try rules in: with nothing in the way, and nobody there unless they are put there. */

export const TILE = 3200
export const EMPTY: Arena = {
  size: { width: 40 * TILE, height: 40 * TILE },
  things: [],
  starts: [
    { x: 20 * TILE, y: 20 * TILE },
    { x: 22 * TILE, y: 20 * TILE },
  ],
  waves: ARENAS.front.waves,
}

/** A yard in which a fight goes on, and nobody else comes. */
export const quietYard = (
  players: readonly string[] = ["ann"],
  arena: Arena = EMPTY,
): Yard => ({
  ...firstYard("front", { seed: 1, players, step: 0 }, arena),
  phase: { kind: "fight", since: 0 },
  // Far more than any wave has
  come: 1000,
})

export const doing = (
  fight: Partial<FightInput> = {},
  more: Partial<FightingInput> = {},
): FightingInput => ({ ...NO_INPUT, ...more, fight: { aim: 0, ...fight } })

export const runner = (x: number, y: number, more: Partial<Foe> = {}): Foe => ({
  ...{ kind: "runner", does: "walks", since: 0, way: 0 },
  ...{ left: YARD.foes.runner.left, ready: 0, x, y },
  ...more,
})
export const spitter = (x: number, y: number, more: Partial<Foe> = {}): Foe =>
  runner(x, y, { kind: "spitter", left: YARD.foes.spitter.left, ...more })

export const withFighter = (
  yard: Yard,
  more: Partial<Fighter>,
  id = "ann",
): Yard => ({
  ...yard,
  fighters: { ...yard.fighters, [id]: { ...yard.fighters[id], ...more } },
})

/** Nobody does anything. */
export const NOTHING: FightingInputs = {}

/** All the yards of so many steps, with that done in each. The first is after the first step. */
export const played = (
  yard: Yard,
  steps: number,
  inputs: FightingInputs | ((yard: Yard, step: number) => FightingInputs) = {},
  { arena = EMPTY, from = 0 } = {},
): Yard[] => {
  const all: Yard[] = []
  let now = yard
  for (let i = 0; i < steps; i += 1) {
    const step = from + i
    const given = typeof inputs === "function" ? inputs(now, step) : inputs
    now = stepIn(arena, now, step, given, YARD)
    all.push(now)
  }
  return all
}
