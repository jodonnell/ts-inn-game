import { stepArrivals } from "./arrivals"
import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { placeOf, type World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=thief` in the address, never in the game as players have it.
 */

type Rehearsal = (world: World, players: readonly string[]) => GameState

/** An inn without guests at this minute of a later day, with all of the first day over. */
const quietDay = (
  world: World,
  players: readonly string[],
  day: number,
  minute: number,
): GameState => {
  const game = createGame(world, { seed: 1, players })
  const now = day * MINUTES_PER_DAY + minute
  const closing = Object.entries(world.guestRooms).filter(
    ([, { closesOn }]) => closesOn !== undefined,
  )
  return {
    ...game,
    step: game.playFrom! + stepsIn(now - CONFIG.startMinute, CONFIG),
    guests: [],
    mud: [],
    goose: "gone",
    visit: { served: 1 },
    pileUp: 1,
    // The storm has been there, and they have been repaired.
    stormHit: Object.fromEntries(closing.map(([room]) => [room, 1])),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone" as const]),
    ),
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, "rack" as const]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" as const }]),
    ),
    fixtures: Object.fromEntries(
      Object.entries(game.fixtures).map(([id, fixture]) => [
        id,
        // Players make the coffee themselves.
        { ...fixture, done: id !== world.coffee?.machine, work: 0 },
      ]),
    ),
    phone: { ...game.phone, day, calls: [] },
    troubles: { ...game.troubles, day },
    arrivals: { day, came: 0, due: [] },
  }
}

/** Three guests have rooms, and one of them is a thief after a moment: see thief.ts. */
const rehearseThief: Rehearsal = (world, players) => {
  const [day, noon] = [CONFIG.troubles.fromDay, 12 * 60]
  const quiet = quietDay(world, players, day, noon)
  const now = day * MINUTES_PER_DAY + noon
  const rooms = ["room-2", "room-1", "room-3"]
  const come = stepArrivals(
    world,
    { ...quiet, arrivals: { day, came: 0, due: rooms.map(() => now) } },
    CONFIG,
  )
  const guests = come.guests.map((guest, i): Guest => {
    const { mudLeft: _, hallMud: __, worksHere: ___, ...dry } = guest
    void [_, __, ___]
    const room = rooms[i]
    return {
      ...{ ...dry, wet: false, room, waited: 0, plan: "stay", doing: "toBed" },
      ...{ purpose: "rest", decided: day },
      place: world.guestRooms[room].guestDestination,
    }
  })
  // In the hallway, in front of the supply closet
  const closet = Object.values(world.rooms).find(({ furniture }) =>
    furniture.some(({ kind }) => kind === "towels"),
  )
  const place = closet && placeOf(world.rooms, closet.doors[0].to)
  return {
    ...{ ...quiet, ...come, guests },
    ...(place && {
      players: quiet.players.map((player) => ({ ...player, place })),
    }),
    keys: {
      ...quiet.keys,
      ...Object.fromEntries(
        guests.map(({ id }, i) => [rooms[i], { kind: "guest" as const, id }]),
      ),
    },
    troubles: { ...quiet.troubles, thiefAt: now + 10 },
  }
}

const REHEARSALS: Readonly<Record<string, Rehearsal>> = {
  thief: rehearseThief,
}

/** A game just before a trouble of this name, if there is one. */
export const rehearsalOf = (
  world: World,
  trouble: string,
  players: readonly string[],
): GameState | undefined =>
  Object.hasOwn(REHEARSALS, trouble)
    ? REHEARSALS[trouble](world, players)
    : undefined
