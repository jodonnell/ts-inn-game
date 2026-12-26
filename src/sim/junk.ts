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
