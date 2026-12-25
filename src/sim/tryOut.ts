import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import { isRubbish } from "./litter"
import { freshPot } from "./pot"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * Games that begin on a later day, a moment before something goes wrong on it: for trying
 * that out without playing until it comes by chance. `?event=` with its name starts one, in
 * a development build.
 */

type Options = Omit<GameOptions, "scene">

/** One who has slept here before, up in their room and at ease, for a few days more. */
const stayingOn = (
  {
    alarm: _,
    abed: __,
    hungover: ___,
    worksHere: ____,
    craving: _____,
    ...guest
  }: Guest,
  day: number,
  now: number,
  config: Config,
): Guest => {
  void [_, __, ___, ____, _____]
  const { tired, restless } = guest
  const level = config.tiredness.restedAt
  return {
    ...{ ...guest, purpose: "rest", doing: "reading", busyUntil: now + 60 },
    ...{ checksOut: day + 3, decided: day },
    tired: { ...tired, level, at: now - 6 * 60, isFalling: false },
    restless: { ...restless, level: 0, at: now },
  }
}

/**
 * The inn on a later day at some minute after midnight: those who slept there as the game
 * began still do, it is clean, and the storm has nothing more to do to it.
 */
const laterOn = (
  world: World,
  options: Options,
  day: number,
  minute: number,
  config: Config,
): GameState => {
  const game = createGame(world, options)
  const now = day * MINUTES_PER_DAY + minute
  const guests = game.guests
    .filter(({ wasHere, room }) => wasHere && room !== null)
    .map((guest) => stayingOn(guest, day, now, config))
  const isTaken = (room: string) => guests.some((guest) => guest.room === room)
  return {
    ...{
      ...game,
      guests,
      mud: [],
      step: stepsIn(now - config.startMinute, config),
    },
    keys: Object.fromEntries(
      Object.entries(game.keys).map(([room, holder]) => [
        room,
        isTaken(room) ? holder : "rack",
      ]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [
        id,
        id === world.coffee?.machine
          ? freshPot(game, config)
          : { done: true, work: 0 },
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((room) => [room, 0])),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    fire: { fed: now, work: 0 },
    arrivals: { ...game.arrivals, day, due: [] },
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    troubles: { ...game.troubles, day },
  }
}

/** A guest has a full bin and more on the floor, and another only a bit in theirs. */
const mouseRubbish = (
  world: World,
  options: Options,
  config: Config,
): GameState => {
  const { fromDay, rubbishMouse } = config.troubles
  const { rustles, comes } = rubbishMouse
  const state = laterOn(world, options, fromDay, rustles.from - 5, config)
  const [most, some] = state.guests.map(({ room }) => room!)
  const lying = world.rooms[most].litter
    .filter(({ kind, landsAt }) => isRubbish(kind) && landsAt?.length)
    .slice(0, 1)
    .map(({ id, landsAt }) => [id, { kind: "floor", ...landsAt![0] }] as const)
  return {
    ...state,
    bins: { ...state.bins, [some]: 1, [most]: config.binHolds },
    litter: { ...state.litter, ...Object.fromEntries(lying) },
    troubles: {
      ...state.troubles,
      rubbishAt: fromDay * MINUTES_PER_DAY + comes.from,
    },
  }
}

/** Each event by its name. */
const EVENTS = new Map([["mouse-rubbish", mouseRubbish]])

/** A game that begins a moment before the event of this name, or null if there is none. */
export const tryOutOf = (
  world: World,
  name: string,
  options: Options,
  config: Config = CONFIG,
): GameState | null => EVENTS.get(name)?.(world, options, config) ?? null
