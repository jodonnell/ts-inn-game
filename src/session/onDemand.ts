import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

/*
 * A new game that starts right before something that happens on later days, to try it out:
 * `?event=wedding` in a development build. It is the first later day, in an inn whose guests
 * have all gone, with nothing else about to happen.
 */

/** So many minutes before it happens. */
const BEFORE = 5

/** What is drawn for the day, by the name of the event, and at which time of it. */
const EVENTS: Readonly<
  Record<string, Readonly<{ at: number; is: "weddingAt" }>>
> = {
  wedding: { at: CONFIG.troubles.wedding.asks.from, is: "weddingAt" },
}

/** It is missing if there is no such event. */
export const onDemand = (
  name: string | null,
  players: readonly string[],
  seed: number,
): GameState | undefined => {
  if (name === null || !Object.hasOwn(EVENTS, name)) return undefined
  const { at, is } = EVENTS[name]
  const game = createGame(innWorld, { seed, players })
  const day = CONFIG.troubles.fromDay
  const happens = day * MINUTES_PER_DAY + at
  return {
    ...game,
    step: stepsIn(happens - BEFORE - CONFIG.startMinute, CONFIG),
    guests: [],
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, "rack"]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    // Those of the first day have all come.
    arrivals: { ...game.arrivals, came: 0, due: [] },
    troubles: { ...game.troubles, day, [is]: happens },
  }
}
