import type { Config } from "./config"
import type { Work } from "./jobs"
import type { GameState } from "./state"
import type { Junk, World } from "./world"

/*
 * The junk in the cellar, which players break up. It is gone for good then, and what is left
 * of it is the inn's.
 */

const known = new WeakMap<World, ReadonlyMap<string, Junk>>()

/** All junk that there is at first, by its ids. */
export const junkOf = (world: World): ReadonlyMap<string, Junk> => {
  const found =
    known.get(world) ??
    new Map(
      Object.values(world.rooms).flatMap(({ junk = [] }) =>
        junk.map((piece) => [piece.id, piece] as const),
      ),
    )
  known.set(world, found)
  return found
}

type WithJunk = Pick<GameState, "junk">

/** How much work a piece has had: none if it is gone. */
export const workOnJunk = ({ junk }: WithJunk, id: string): number => {
  const piece = Object.hasOwn(junk, id) ? junk[id] : "gone"
  return piece === "gone" ? 0 : piece.work
}

/** The junk after a step, given what was worked on. Unlike other jobs it loses no work. */
export const stepJunk = (
  world: World,
  { junk }: WithJunk,
  worked: readonly Work[],
  { cellar }: Config,
): GameState["junk"] =>
  worked.reduce((now, { job: id, work: done }) => {
    const piece = junkOf(world).get(id)
    if (!piece || now[id] === "gone") return now
    const work = workOnJunk({ junk: now }, id) + done
    const isGone = work >= cellar.junk[piece.kind].workSteps
    return { ...now, [id]: isGone ? "gone" : { work } }
  }, junk)
