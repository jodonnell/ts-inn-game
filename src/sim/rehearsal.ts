import { stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=geyser` in the address, never in the game as players have it. The days before
 * have not been played: whoever slept in the inn as it began is still there.
 */

type Rehearsal = (world: World, players: readonly string[]) => GameState

const DAY = 24 * 60
/** How many minutes before it a game begins. */
const AHEAD = 5

/** A morning of the first day on which things go wrong by chance, at this minute of it. */
const laterDay = (
  world: World,
  players: readonly string[],
  minute: number,
): GameState => {
  const day = CONFIG.troubles.fromDay
  const now = day * DAY + minute
  const game = createGame(world, { seed: 1, players })
  const upSince = now - 60
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map(({ abed: _, alarm: __, outing: ___, ...guest }): Guest => {
      void [_, __, ___]
      return {
        ...{ ...guest, checksOut: day + 2, decided: day, busyUntil: now },
        ...{ plan: "stay", doing: "toDesk" },
        tired: {
          ...{ ...guest.tired!, isFalling: false },
          ...{ level: CONFIG.tiredness.restedAt, at: upSince },
        },
        place: world.guestRooms[guest.room!].guestDestination,
      }
    })
  const state: GameState = {
    ...{ ...game, guests, mud: [] },
    step: game.playFrom! + stepsIn(now - CONFIG.startMinute, CONFIG),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // What is drawn as a day begins has been, for this one.
    arrivals: { day, came: 0, due: [] },
    phone: { ...game.phone, day, calls: [] },
    troubles: { ...game.troubles, day },
  }
  return tick(world, state, {})
}

const REHEARSALS: Readonly<Record<string, Rehearsal>> = {
  geyser: (world, players) => {
    const { from } = CONFIG.troubles.geyser.comes
    const state = laterDay(world, players, from)
    const geyserAt = state.troubles.day * DAY + from + AHEAD
    return { ...state, troubles: { ...state.troubles, geyserAt } }
  },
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
