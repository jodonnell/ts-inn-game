import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=coffee-envy` in the address, never in the game as players have it.
 */

/** How many minutes before it a game begins. */
const AHEAD = 10

/**
 * An afternoon on the first day on which it can happen, with everybody who slept there
 * at the start still up in their rooms, and nobody new to come.
 */
const rehearseEnvy = (world: World, players: readonly string[]): GameState => {
  const { fromDay: day, envy } = CONFIG.troubles
  const envyAt = day * MINUTES_PER_DAY + envy.comes.from
  const at = envyAt - AHEAD
  const game = createGame(world, { seed: 1, players })
  const fresh = { level: 0, at }
  const guests = game.guests.flatMap((each): Guest[] => {
    const { abed: _, alarm: __, worksHere: ___, ...others } = each
    const { hungover: ____, craving, ...guest } = others
    void [_, __, ___, ____]
    if (!guest.wasHere) return []
    const { restedAt } = CONFIG.tiredness
    const rises = craving?.rises ?? CONFIG.coffee.rises.from
    return [
      {
        ...{ ...guest, purpose: "rest", doing: "reading", busyUntil: at },
        ...{ checksOut: day + 1, decided: day, walked: true },
        tired: { ...guest.tired, level: restedAt, at, isFalling: false },
        restless: { ...guest.restless, ...fresh },
        craving: { ...fresh, rises },
      },
    ]
  })
  const damaged = Object.entries(world.guestRooms).flatMap(
    ([room, { closesOn }]) => (closesOn === undefined ? [] : [[room, 0]]),
  )
  const state: GameState = {
    ...{ ...game, guests, mud: [], paidUp: day - 1 },
    step: game.step + stepsIn(at - CONFIG.startMinute, CONFIG),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // The storm has been, and what it closed is open again.
    stormHit: Object.fromEntries(damaged),
    arrivals: { day, came: 0, due: [] },
    phone: { ...game.phone, day },
    troubles: { ...game.troubles, day, envy: { at: envyAt, rooms: {} } },
  }
  return tick(world, state, {})
}

const REHEARSALS: Readonly<Record<string, typeof rehearseEnvy>> = {
  "coffee-envy": rehearseEnvy,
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
