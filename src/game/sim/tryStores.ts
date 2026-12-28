import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { ProjectId } from "@/src/sim/projects"
import { placeOfWork } from "@/src/sim/projects"
import { middleOf, type Place, type World } from "@/src/sim/world"
import { afternoonInTown } from "./begin"
import { TOWN_CONFIG } from "./config"
import type { WholeState } from "./state"

/*
 * Games to try out what is built for the storeroom: see projects.ts in src/sim. None of them is
 * ever saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

/** All that the stages of something take. */
const takenBy = (id: ProjectId): readonly LootId[] =>
  TOWN_CONFIG.projects[id].stages.flatMap(({ takes }) =>
    Object.entries(takes).flatMap(([what, many]) =>
      Array.from({ length: many }, () => what as LootId),
    ),
  )

/** Everybody is to the right of where something is worked on, one below the other. */
const withAllAt = (
  world: World,
  state: WholeState,
  id: ProjectId,
): WholeState => {
  const at = placeOfWork(world, id, 0, TOWN_CONFIG)!
  const x = at.x + at.width + TOWN_CONFIG.playerHalfSize + 1
  const { y } = middleOf(at)
  const placeOf = (i: number): Place =>
    state.players.length > 1 ? { x, y: y + (i * 2 - 1) * 1700 } : { x, y }
  return {
    ...state,
    players: state.players.map((each, i) => ({ ...each, place: placeOf(i) })),
  }
}

const LARGE = ["painting", "blanket", "pots"] as const
const SMALL = ["soap", "tins", "wine", "book", "comb"] as const

/** The chest is full, with all in it that its shelves take, and everybody has brought more. */
const byRack: Begin = (world, options) => {
  const state = afternoonInTown(world, options)
  const small = Array.from(
    { length: CHEST.columns * CHEST.rows },
    (_, i) => SMALL[i % SMALL.length],
  )
  const chest = packOf([...takenBy("shelves"), ...LARGE, ...small], CHEST)
  const brought = packOf(["blanket", "silver", "coffee"])
  const packs = Object.fromEntries(options.players.map((id) => [id, brought]))
  const town = { ...state.town!, chest, packs }
  return withAllAt(world, { ...state, town }, "shelves")
}

/** By what they are asked for in the address: see newGame.ts. */
export const STORE_TRIALS = {
  "town-shelves": byRack,
} as const satisfies Readonly<Record<string, Begin>>
