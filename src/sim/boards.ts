import type { Config } from "./config"
import { isBroken, stepsToMend } from "./disrepair"
import { workAfter, type Work } from "./jobs"
import { shared } from "./shared"
import type { BoardState, GameState } from "./state"
import type { World } from "./world"

/*
 * Broken floorboards that players repair, for good. Where they are is up to the world: see
 * disrepair.ts.
 */

const known = new WeakMap<World, ReadonlySet<string>>()

/** The ids of all boards of the inn that are broken at first. */
export const brokenIn = (world: World): ReadonlySet<string> => {
  const found =
    known.get(world) ??
    new Set(
      Object.values(world.rooms).flatMap(({ boards = [] }) =>
        boards.filter(isBroken).map(({ id }) => id),
      ),
    )
  known.set(world, found)
  return found
}

/** Whether all of these are mended, by the boards of a state, as none ever changes. */
const mended = new WeakMap<GameState["boards"], boolean>()

const areMended = (boards: GameState["boards"]): boolean => {
  const known =
    mended.get(boards) ??
    Object.values(boards).every((board) => board === "mended")
  mended.set(boards, known)
  return known
}

/** The boards after a step, given what was worked on. */
export const stepBoards = (
  world: World,
  { boards, innOwns }: Pick<GameState, "boards" | "innOwns">,
  worked: readonly Work[],
  config: Config,
): GameState["boards"] => {
  if (areMended(boards) && !worked.some(({ job }) => brokenIn(world).has(job)))
    return boards
  const workSteps = stepsToMend({ innOwns }, config)
  const ids = new Set([
    ...Object.keys(boards),
    ...worked.flatMap(({ job }) => (brokenIn(world).has(job) ? [job] : [])),
  ])
  const after = [...ids].flatMap((id): (readonly [string, BoardState])[] => {
    const board = boards[id] ?? { work: 0 }
    if (board === "mended") return [[id, board]]
    const work = workAfter(worked, id, board.work)
    if (work === 0) return []
    if (work >= workSteps) return [[id, "mended"]]
    return [[id, work === board.work ? board : { work }]]
  })
  return shared(boards, Object.fromEntries(after))
}
