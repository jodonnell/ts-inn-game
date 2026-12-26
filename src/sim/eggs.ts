import type { Config } from "./config"
import { nearestInReach } from "./reach"
import type { Egg, GameState, Player } from "./state"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The eggs that the hen lays on the floor: see hen.ts. Who picks one up has it in a
 * pocket, so that there is no need for a free hand, and can leave all they have at the
 * front desk, where whole ones are worth a little.
 */

/** What a tap does beside an egg, and at the front desk with any in a pocket. */
export type EggTap =
  Readonly<{ kind: "takeEgg"; id: string }> | Readonly<{ kind: "leaveEggs" }>

/** The floor that an egg lies on. */
export const eggArea = (
  { place: { x, y } }: Pick<Egg, "place">,
  { hen: { eggTiles }, unitsPerTile }: Config,
): Rect => {
  const size = eggTiles * unitsPerTile
  return { x: x - size / 2, y: y - size / 2, width: size, height: size }
}

/** The front desk, or null in an inn without one. */
export const deskOf = ({ rooms, desk }: World): Rect | null =>
  Object.values(rooms)
    .filter(({ markers }) =>
      Object.values(markers).some(({ x, y }) => x === desk.x && y === desk.y),
    )
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "desk") ?? null

/** Those that lie in a room, each to be picked up. */
export const eggsIn = (
  world: World,
  { hen }: Pick<GameState, "hen">,
  room: string,
  config: Config,
): (Rect & Readonly<{ tap: EggTap }>)[] =>
  (hen?.eggs ?? [])
    .filter(({ place }) => roomAt(world, place) === room)
    .map((egg) => ({
      ...eggArea(egg, config),
      tap: { kind: "takeEgg", id: egg.id },
    }))

/** The egg that a player would pick up from here. */
export const eggTapOf = (
  world: World,
  state: Pick<GameState, "hen">,
  from: Place,
  config: Config,
): EggTap | null => {
  if (!state.hen) return null
  const near = eggsIn(world, state, roomAt(world, from), config)
  return nearestInReach(from, near, config)?.tap ?? null
}

/** The desk, if it is in this room, and there are eggs to leave at it. */
export const deskForEggs = (
  world: World,
  { eggs = 0 }: Player,
  room: string,
): (Rect & Readonly<{ tap: EggTap }>)[] => {
  const desk = eggs > 0 && roomAt(world, world.desk) === room && deskOf(world)
  return desk ? [{ ...desk, tap: { kind: "leaveEggs" } }] : []
}

type Tapped = Pick<GameState, "players" | "hen" | "eggMoney">

/** The state after such a tap. It changes nothing if somebody else has just had the egg. */
export const tapEgg = <T extends Tapped>(
  state: T,
  tap: EggTap,
  playerId: string,
  config: Config,
): T => {
  const { players, hen, eggMoney = 0 } = state
  const { eggs: had = 0 } = players.find(({ id }) => id === playerId)!
  const withEggs = (count: number) =>
    players.map((player) => {
      if (player.id !== playerId) return player
      const { eggs: _, ...others } = player
      void _
      return count > 0 ? { ...others, eggs: count } : others
    })
  if (tap.kind === "leaveEggs") {
    if (had === 0) return state
    const worth = had * config.hen.worth
    return { ...state, players: withEggs(0), eggMoney: eggMoney + worth }
  }
  if (!hen?.eggs.some(({ id }) => id === tap.id)) return state
  const eggs = hen.eggs.filter(({ id }) => id !== tap.id)
  return { ...state, players: withEggs(had + 1), hen: { ...hen, eggs } }
}
