import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import type { Config } from "@/src/sim/config"
import { isStuck } from "@/src/sim/walking"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"

/* Who isn't quite right stands in the lobby, with their face to the wall. */

/** So many tiles away from a door at least. */
const CLEAR = 1.6

const known = new WeakMap<World, readonly Place[]>()

/** Where one can stand in the lobby right before the back wall, away from its doors. */
const atBackWall = (world: World, config: Config): readonly Place[] => {
  const before = known.get(world)
  if (before) return before
  const lobby = world.rooms[roomAt(world, world.desk)]
  const { unitsPerTile: tile, playerHalfSize: half } = config
  const isFree = (place: Place) =>
    findRoom(world, place) === roomAt(world, world.desk) &&
    !isStuck(place, lobby, config)
  const all = lobby.walls.flatMap((wall) =>
    Array.from({ length: Math.ceil(wall.width / tile) }, (_, i) => ({
      x: Math.round(wall.x + (i + 0.5) * tile),
      y: Math.round(wall.y + wall.height + half + 1),
    })).filter(
      (place) =>
        isFree(place) &&
        isFree({ ...place, y: place.y + tile }) &&
        lobby.doors.every(
          (door) => farBetween(middleOf(door), place) > CLEAR * tile,
        ),
    ),
  )
  known.set(world, all)
  return all
}

/**
 * Where somebody goes next to stand before the wall, always at the same place for the same seed
 * and number. They come up to it from in front, and so have their face to it.
 */
export const towardsWall = (
  world: World,
  { x, y }: Place,
  [seed, which]: readonly [number, number],
  config: Config,
): Readonly<{
  goal: Place
  isLast: boolean
  /** Right in front of where they stand. */
  before: Place
}> => {
  const all = atBackWall(world, config)
  if (all.length === 0)
    return { goal: world.desk, isLast: true, before: world.desk }
  const at = all[chance(seed, "wall", which, all.length)]
  const { unitsPerTile: tile } = config
  const isUpTo = x === at.x && y >= at.y && y - at.y <= tile
  const before = { x: at.x, y: at.y + tile }
  return { goal: isUpTo ? at : before, isLast: isUpTo, before }
}
