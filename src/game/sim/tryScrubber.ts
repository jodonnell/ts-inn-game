import type { World } from "@/src/sim/world"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { afternoonInTown } from "./begin"
import { TOWN_CONFIG } from "./config"
import { burnsInADay } from "./generator"
import { pieceIn } from "./places"
import type { WholeState } from "./state"

/*
 * A game to try out what the scrubber is made better by: see scrubber.ts. It is never saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

/** So much of what goes in a day is in the tank: it runs dry some minutes later, with a can at hand. */
const HAS_LEFT = 0.24

/** All that the steps take after the first, thing by thing. */
const forTheOthers = (): readonly LootId[] =>
  TOWN_CONFIG.projects.scrubber.stages
    .slice(1)
    .flatMap(({ takes }) =>
      Object.entries(takes).flatMap(([what, many]) =>
        Array.from({ length: many }, () => what as LootId),
      ),
    )

/** Everybody is before the scrubber. What the first step takes is at hand, and what the others do is in the chest. */
const atScrubber: Begin = (world, options) => {
  const state = afternoonInTown(world, options)
  const town = state.town!
  const { area } = pieceIn(world, "scrubber")!
  const off = TOWN_CONFIG.playerHalfSize + 1
  const { metal } = TOWN_CONFIG.projects.scrubber.stages[0].takes
  return {
    ...state,
    players: state.players.map((each, i) => ({
      ...each,
      place: {
        x: area.x + off + i * 2 * off,
        y: area.y + area.height + off,
      },
    })),
    town: {
      ...town,
      tank: Math.round(HAS_LEFT * burnsInADay(state)),
      stock: { ...town.stock, metal: metal!, fuel: 1 },
      chest: packOf(forTheOthers(), CHEST),
    },
  }
}

/** By what it is asked for in the address: see newGame.ts. */
export const SCRUBBER_TRIALS = {
  "town-scrubber": atScrubber,
} as const satisfies Readonly<Record<string, Begin>>
