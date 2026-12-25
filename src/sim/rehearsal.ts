import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=early-guest` in the address, never in the game as players have it.
 */

/** How many minutes before it a game begins. */
const AHEAD = 10

const SEED = 1

/**
 * The first later day, as if all before it had gone well. Everybody who is there has
 * slept since midnight, and checks out that day.
 */
const rehearseEarlyGuest = (
  world: World,
  players: readonly string[],
): GameState => {
  const { fromDay, early } = CONFIG.troubles
  const midnight = fromDay * MINUTES_PER_DAY
  const earlyAt = midnight + early.comes
  const game = createGame(world, { seed: SEED, players })
  const closedRooms = Object.entries(world.guestRooms).flatMap(
    ([room, { closesOn = Infinity }]) => (closesOn <= fromDay ? [room] : []),
  )
  const guests = game.guests
    .filter(({ room }) => room !== null && !closedRooms.includes(room))
    .map((guest): Guest => {
      const tired = {
        ...guest.tired,
        ...{ level: CONFIG.tiredness.bedFrom, at: midnight, isFalling: true },
      }
      return {
        ...{ ...guest, tired, doing: "sleeping", abed: true },
        checksOut: fromDay,
        alarm: midnight + CONFIG.wakeToCheckOut.to,
      }
    })
  const isThere = (room: string) => guests.some((each) => each.room === room)
  return {
    ...{ ...game, guests, closedRooms, mud: [], goose: "gone" },
    step: stepsIn(earlyAt - AHEAD - CONFIG.startMinute, CONFIG),
    keys: Object.fromEntries(
      Object.entries(game.keys).map(([room, holder]) => [
        room,
        isThere(room) ? holder : "rack",
      ]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    stormHit: Object.fromEntries(closedRooms.map((room) => [room, 0])),
    // It has been dark once, as on every first day.
    ...{ power: { back: 0 }, pileUp: 0, paidUp: fromDay - 1 },
    arrivals: { day: fromDay, came: 0, due: [] },
    troubles: { ...game.troubles, day: fromDay, earlyAt },
  }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseEarlyGuest>> = {
  "early-guest": rehearseEarlyGuest,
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
