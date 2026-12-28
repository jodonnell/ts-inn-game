import type { Config } from "./config"
import { deal, seedRandom } from "@/src/shared/sim/random"
import { isInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Player } from "./state"
import { isOnOuting, isStayingOn } from "./stays"
import { suiteOf, roomAt, type Furniture, type World } from "./world"

/*
 * Who is still up at midnight falls asleep on the floor where they are: see bedtime.ts.
 * That tires nobody. But in the hallway or the lobby some of the guests find them there,
 * and in a guest's room whoever has it does, and they like the inn less for it.
 */

/** Whether players sleep in it: the bed or the daybed of the manager's room. */
export const isBedOfPlayers = ({ kind }: Pick<Furniture, "kind">): boolean =>
  kind === "bed" || kind === "daybed"

/** Whether somebody sleeps, but not in the bed or the daybed of the players. */
export const isOnFloor = (
  { rooms }: Pick<World, "rooms">,
  { inBed, place }: Pick<Player, "inBed" | "place">,
  config: Config,
): boolean =>
  inBed !== undefined &&
  !rooms[roomAt({ rooms }, place)].furniture.some(
    (each) => isBedOfPlayers(each) && isInReach(place, each, config),
  )

/** The rooms that all guests come through. */
const isPublic = (world: World, room: string) =>
  room === roomAt(world, world.desk) ||
  Object.values(world.guestRooms).some(
    ({ hallwayEntrance }) => roomAt(world, hallwayEntrance) === room,
  )

/** The guests who have found somebody that has just fallen asleep on the floor. */
export const stepOnTheFloor = (
  world: World,
  before: Pick<GameState, "players">,
  state: Pick<GameState, "players" | "guests" | "step">,
  config: Config,
): GameState["guests"] => {
  const fallen = state.players.filter(
    (player) =>
      isOnFloor(world, player, config) &&
      before.players.some(
        ({ id, inBed }) => id === player.id && inBed === undefined,
      ),
  )
  if (fallen.length === 0) return state.guests
  const night = fallen[0].inBed!
  const hasFound = ({ foundAsleep }: Guest) =>
    foundAsleep?.includes(night) ?? false
  const there = state.guests.filter(
    (guest) => guest.room !== null && isStayingOn(guest) && !isOnOuting(guest),
  )
  const finding = new Set<string>()
  const rooms = fallen.map(({ place }) => roomAt(world, place))
  for (const { id, room } of there)
    if (rooms.some((each) => suiteOf(world, each) === room)) finding.add(id)
  // However many lie there, it is talked of once.
  if (
    rooms.some((room) => isPublic(world, room)) &&
    !state.guests.some(hasFound)
  ) {
    const some = Math.ceil(there.length * config.bedtime.falls.found)
    const { dealt } = deal(there, some, seedRandom(state.step))
    for (const { id } of dealt) finding.add(id)
  }
  return shared(
    state.guests,
    state.guests.map((guest) =>
      finding.has(guest.id) && !hasFound(guest)
        ? { ...guest, foundAsleep: [...(guest.foundAsleep ?? []), night] }
        : guest,
    ),
  )
}
