import { wayToBed } from "./beds"
import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * A game on the morning of the day on which the Ostranders come, for tests and for trying
 * it out: `?event=ostranders` in a development build. See ostranders.ts.
 */

/** When it begins, and when the two are due: in minutes after midnight. */
const BEGINS = 10 * 60 + 20
const ONE_COMES = 10 * 60 + 35

/** The room of the one guest who is there, who could be woken. */
const TAKEN = "room-2"

/** Somebody who has been there for a while, up and reading in bed. */
const stayingOn = (
  world: World,
  { doors }: GameState,
  guest: Guest,
  now: number,
  day: number,
): Guest => {
  const { abed: _, hungover: __, alarm: ___, worksHere: ____, ...rest } = guest
  void [_, __, ___, ____]
  const spot = world.guestRooms[TAKEN].guestDestination
  const bed = wayToBed(world, doors, TAKEN, spot, CONFIG)
  const checksOut = day + 2
  return {
    ...{ ...rest, purpose: "rest", plan: "stay", doing: "reading" },
    ...{ room: TAKEN, place: bed?.down ?? spot },
    ...{ decided: day, checksOut, alarm: checksOut * MINUTES_PER_DAY + 7 * 60 },
    tired: { ...guest.tired, level: 20_000, at: now, isFalling: false },
    restless: { ...guest.restless, level: 0, at: now },
  }
}

/** With one guest in the inn, all rooms open and made up, and all else over that was. */
export const ostranderDay = (
  world: World,
  options: GameOptions,
  config: Config = CONFIG,
): GameState => {
  const game = createGame(world, { ...options, scene: false })
  const day = config.troubles.fromDay
  const now = day * MINUTES_PER_DAY + BEGINS
  const step = stepsIn(now - config.startMinute, config)
  const one = day * MINUTES_PER_DAY + ONE_COMES
  const guest = game.guests.find(({ room }) => room === TAKEN)
  const guests = guest ? [stayingOn(world, game, guest, now, day)] : []
  return {
    ...{ ...game, step, guests, mud: [] },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [
        room,
        guest && room === TAKEN ? { kind: "guest", id: guest.id } : "rack",
      ]),
    ),
    fixtures: Object.fromEntries(
      Object.entries(game.fixtures).map(([id, fixture]) => [
        id,
        id === world.coffee?.machine ? fixture : { done: true, work: 0 },
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    ...{ goose: "gone", pileUp: 0 },
    fire: { fed: now, work: 0 },
    // The storm has been in all rooms that it gets into, and they are open again.
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    troubles: { ...game.troubles, day, ostranders: true },
    arrivals: {
      ...{ day, came: 0, named: ["neil", "carla"] },
      due: [one, one + config.arrivals.later.apart],
    },
  }
}
