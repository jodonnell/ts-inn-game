import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import type { ProjectId } from "@/src/sim/projects"
import { placeOfWork } from "@/src/sim/projects"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { afternoonInTown } from "./begin"
import { TOWN_CONFIG } from "./config"
import { FULL } from "./barrel"
import type { WholeState } from "./state"
import { withWeather } from "./weather"

/*
 * Games to try out what is built for the storeroom, and the rain barrel: see projects.ts in src/sim. None of them is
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

/** Everybody is beside where something is worked on, one below the other, on the side of the room. */
const withAllAt = (
  world: World,
  state: WholeState,
  id: ProjectId,
): WholeState => {
  const at = placeOfWork(world, id, 0, TOWN_CONFIG)!
  const { x: middle, y } = middleOf(at)
  const [floor] = world.rooms[roomAt(world, middleOf(at))].floors
  const off = TOWN_CONFIG.playerHalfSize + 1
  const x =
    middle < floor.x + floor.width / 2 ? at.x + at.width + off : at.x - off
  const placeOf = (i: number): Place =>
    state.players.length > 1 ? { x, y: y + (i * 2 - 1) * 1700 } : { x, y }
  return {
    ...state,
    players: state.players.map((each, i) => ({ ...each, place: placeOf(i) })),
  }
}

const withTown = (
  state: WholeState,
  own: Partial<NonNullable<WholeState["town"]>>,
): WholeState => ({ ...state, town: { ...state.town!, ...own } })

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
  return withAllAt(world, withTown(state, { chest, packs }), "shelves")
}

/** All that the barrel takes lies in the chest. */
const byTap: Begin = (world, options) => {
  const state = afternoonInTown(world, options)
  const chest = packOf(takenBy("barrel"), CHEST)
  return withAllAt(world, withTown(state, { chest }), "barrel")
}

/** It is built and full, and it rains. */
const byFullBarrel: Begin = (world, options) => {
  const state = withWeather(afternoonInTown(world, options), "rain")
  const { barrel: _, ...projects } = state.projects!
  void _
  const barrel = { since: state.step, left: FULL }
  return withAllAt(
    world,
    withTown({ ...state, projects }, { barrel }),
    "barrel",
  )
}

/** By what they are asked for in the address: see newGame.ts. */
export const STORE_TRIALS = {
  "town-shelves": byRack,
  "town-barrel": byTap,
  "town-barrel-full": byFullBarrel,
} as const satisfies Readonly<Record<string, Begin>>
