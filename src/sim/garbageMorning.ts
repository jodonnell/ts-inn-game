import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import { truckOn } from "./garbage"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins on the first morning on which the garbage truck comes, a little before
 * it does: to try that out, without playing all days before it. No game of players begins so.
 */

/** How long before the truck it begins, in minutes of the clock. */
// A minute: enough for one player to bring the big bag out, if they go straight for it
const BEFORE = 100

/** What waits for it: so many bags in the big can, and in the big bin already. */
const WAITING = { inCan: 5, inBigBin: 3 }

/** A sleeping guest, with their whole stay so many days later. */
const movedOn = (guest: Guest, days: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  return {
    ...guest,
    ...{ cameOn: cameOn + days, checksOut: checksOut + days },
    ...(alarm !== undefined && { alarm: alarm + minutes }),
    tired: { ...tired, at: tired.at + minutes },
    restless: { ...restless, at: restless.at + minutes },
    ...(craving && { craving: { ...craving, at: craving.at + minutes } }),
  }
}

const filled = (all: Readonly<Record<string, number>>, count: number) =>
  Object.fromEntries(Object.keys(all).map((room) => [room, count]))

/**
 * The guests of the first morning, asleep in their rooms, but no walk-in, and nothing left
 * of what the first day has for itself.
 */
export const garbageMorning = (
  world: World,
  { seed, players }: Readonly<{ seed: number; players: readonly string[] }>,
  config: Config = CONFIG,
): GameState => {
  const game = createGame(world, { seed, players })
  let day = config.garbage.fromDay
  while (truckOn(day, config) === undefined) day += 1
  const truckAt = truckOn(day, config)!
  let state: GameState = {
    ...{ ...game, mud: [], goose: "gone", pileUp: 0, paidUp: day - 1 },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => movedOn(guest, day)),
    step: stepsIn(day * MINUTES_PER_DAY, config),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // As if each room that the storm gets into had been repaired since
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    fire: { ...game.fire, fed: game.fire.fed + day * MINUTES_PER_DAY },
    // Nothing else goes wrong on that day.
    troubles: { ...game.troubles, day, truckAt },
    cans: filled(game.cans, WAITING.inCan),
    dumpsters: filled(game.dumpsters, WAITING.inBigBin),
  }
  while (timeOf(state, config) < truckAt - BEFORE)
    state = tick(world, state, {}, config)
  return state
}
