import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import type { GameState, Guest } from "./state"
import { createGame, type GameOptions } from "./createGame"
import type { World } from "./world"

/*
 * A game that is well into a later day, without playing all that comes before: to try out
 * what only happens then, in the dev build and in tests. Everything of the first day is
 * over, nothing is left to do, and nobody new is to come.
 */

/** Sunday, */
const DAY = CONFIG.troubles.fromDay
/** at 6:30 PM: a moment before anything of the evening begins */
const MINUTE = 18 * 60 + 30
/** A day that no such game gets to */
const NEVER = 100_000

/** A guest who has had a quiet day, and is in their room, up and well. */
const atHome = (guest: Guest, now: number): Guest => {
  const { abed: _, alarm: __, hungover: ___, worksHere: ____, ...rest } = guest
  void [_, __, ___, ____]
  const { rises, falls } = guest.tired
  return {
    ...rest,
    ...{ plan: "stay", doing: "reading", purpose: "rest" },
    ...{ decided: DAY, walked: true, checksOut: DAY + 2 },
    busyUntil: now + 90,
    tired: { level: 30_000, at: now, rises, falls, isFalling: false },
    restless: { ...guest.restless, level: 0, at: now },
    ...(guest.craving && {
      craving: { ...guest.craving, level: 0, at: now },
    }),
  }
}

/** The state of such a game on its evening. */
export const stagedEvening = (
  world: World,
  options: Omit<GameOptions, "scene">,
): GameState => {
  const game = createGame(world, options)
  const now = DAY * MINUTES_PER_DAY + MINUTE
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => atHome(guest, now))
  return {
    ...game,
    step: stepsIn(now - CONFIG.startMinute, CONFIG),
    ...{ guests, mud: [], pileUp: 0, goose: "gone" },
    arrivals: { day: NEVER, came: 0, due: [] },
    troubles: { ...game.troubles, day: DAY },
    phone: { ...game.phone, day: DAY },
    fire: { fed: now, work: 0 },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    fixtures: Object.fromEntries(
      Object.entries(game.fixtures).map(([id, fixture]) => [
        id,
        id === world.coffee?.machine ? fixture : { done: true, work: 0 },
      ]),
    ),
    // The storm got into no room, and won't.
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
  }
}

/** The same, with a guest who gives her belongings away a little later: see priscilla.ts. */
export const priscillasEvening = (
  world: World,
  options: Omit<GameOptions, "scene">,
): GameState => {
  const state = stagedEvening(world, options)
  const keepsakesAt = DAY * MINUTES_PER_DAY + MINUTE + 5
  const [her, ...others] = state.guests
  const { look } = CONFIG.keepsakes
  return {
    ...{ ...state, guests: [{ ...her, look }, ...others] },
    troubles: { ...state.troubles, keepsakesAt },
  }
}

/** What there is to try out, by the name to ask for it by: `?event=priscilla`. */
export const STAGED: Readonly<
  Record<
    string,
    (world: World, options: Omit<GameOptions, "scene">) => GameState
  >
> = { priscilla: priscillasEvening }
