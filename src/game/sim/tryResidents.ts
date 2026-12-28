import type { World } from "@/src/sim/world"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { afternoonInTown } from "./begin"
import { goOut } from "./leaving"
import type { WholeState } from "./state"

/*
 * Games to try out those who live at the inn in, each next to what it is about. None of them is
 * ever saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

/** Everybody is out there already, beside the armorer, who has only to be freed. */
const besideArmorer: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, options)
  const out = goOut(afternoon, afternoon.town!)
  const { x, y } = mapOf(options.map).people.armorer
  const yard = out.yard!
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, fighter], i) => [
      id,
      { ...fighter, x: x - Math.round(1.1 * TILE), y: y + (i * 2 - 1) * 1000 },
    ]),
  )
  return { ...out, yard: { ...yard, fighters } }
}

/** By what they are asked for in the address: see newGame.ts. */
export const RESIDENT_TRIALS = {
  "town-armorer": besideArmorer,
} as const satisfies Readonly<Record<string, Begin>>
