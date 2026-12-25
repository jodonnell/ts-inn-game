import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame } from "./createGame"
import { freshPot } from "./pot"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * A game that starts on a later day, a while before something goes wrong: to try that out in
 * a development build, see `startGame` in newGame.ts, and in tests.
 */

/** What is drawn for the day of each, given when it is to begin. */
const EVENTS: Readonly<
  Record<string, (at: number) => Omit<Troubles, "random" | "day">>
> = {
  valuer: (valuerAt) => ({ valuerAt }),
}

/** It begins at noon, so many minutes after the start: 37 seconds. */
const BEFORE = 60
const NOON = MINUTES_PER_DAY / 2

/**
 * The game, or undefined if there is no such event. The guests of the first day have gone,
 * and new ones come as on any later day. All is clean, and there is coffee.
 */
export const startOn = (
  world: World,
  event: string,
  { seed, players }: Readonly<{ seed: number; players: readonly string[] }>,
): GameState | undefined => {
  if (!Object.hasOwn(EVENTS, event)) return undefined
  const game = createGame(world, { seed, players })
  const day = CONFIG.troubles.fromDay
  const at = day * MINUTES_PER_DAY + NOON
  const now = at - BEFORE
  const all = <T, To>(things: Readonly<Record<string, T>>, to: To) =>
    Object.fromEntries(Object.keys(things).map((id) => [id, to]))
  const machine = world.coffee?.machine
  return {
    ...game,
    step: stepsIn(now - CONFIG.startMinute, CONFIG),
    guests: [],
    mud: [],
    keys: all(game.keys, "rack" as const),
    mice: all(game.mice, "gone" as const),
    goose: "gone",
    litter: all(game.litter, { kind: "putAway" } as const),
    fixtures: {
      ...all(game.fixtures, { done: true, work: 0 }),
      ...(machine && { [machine]: freshPot({ innOwns: [] }, CONFIG) }),
    },
    fire: { fed: now, work: 0 },
    // As if the first day had run its course, and the storm had closed no room
    pileUp: 0,
    stormHit: all(world.guestRooms, 0),
    troubles: { ...game.troubles, day, ...EVENTS[event](at) },
  }
}
