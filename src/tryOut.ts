import { stepsIn } from "./sim/clock"
import { CONFIG } from "./sim/config"
import { innWorld } from "./sim/rooms"
import { createGame, type GameState } from "./sim/state"

/*
 * Later days on which one event is about to begin, to try it out without playing up to it:
 * `?event=dog` in a development build has a new game alone start on that day.
 */

const HOUR = 60
const DAY = 24 * HOUR

/** Changes such a day for its event, given the minute that it starts at. */
type Event = (day: number, now: number) => Partial<GameState>

const EVENTS: Readonly<Record<string, Event>> = {
  // With the next guest, a few minutes later: see dog.ts.
  dog: (day, now) => ({ troubles: { random: 1, day, dogAt: now } }),
}

/** The morning of the first later day, with all rooms free and made up, and guests to come. */
const quietDay = (seed: number, players: readonly string[]) => {
  const { fromDay } = CONFIG.troubles
  const { comes } = CONFIG.arrivals.later
  const now = fromDay * DAY + comes.from - 2
  const game = createGame(innWorld, { seed, players })
  const state: GameState = {
    ...{ ...game, guests: [], mud: [], goose: "gone", pileUp: 0 },
    step: stepsIn(now - CONFIG.startMinute, CONFIG),
    fire: { fed: now, work: 0 },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [
        id,
        { done: id !== innWorld.coffee?.machine, work: 0 },
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((id) => [id, 0])),
    // The storm has got into those that it does, and each has been repaired.
    stormHit: Object.fromEntries(
      Object.entries(innWorld.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    arrivals: {
      ...{ day: fromDay, came: 0 },
      due: [3, 63, 123].map((later) => now + later),
    },
  }
  return { state, day: fromDay, now }
}

/** The state that a game starts in to try out this event, if there is one of that name. */
export const dayWith = (
  event: string | null,
  seed: number,
  players: readonly string[],
): GameState | undefined => {
  if (event === null || !Object.hasOwn(EVENTS, event)) return undefined
  const { state, day, now } = quietDay(seed, players)
  return { ...state, ...EVENTS[event](day, now) }
}
