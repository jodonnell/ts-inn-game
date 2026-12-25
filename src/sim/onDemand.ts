import { wayToBed } from "./beds"
import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days, to be started at once, for tests and in the dev build with
 * `?event=<id>`. Each gives a game in which it is about to begin.
 */

type Start = (world: World, options: GameOptions, config: Config) => GameState

/** An inn on some later day at a time, with all rooms open, and all of the first day over. */
const laterDay = (
  world: World,
  options: GameOptions,
  day: number,
  minuteOfDay: number,
  config: Config,
): GameState => {
  const game = createGame(world, { ...options, scene: false })
  const now = day * MINUTES_PER_DAY + minuteOfDay
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((each, i): Guest => {
      const { alarm: _, hungover: __, abed: ___, ...guest } = each
      void [_, __, ___]
      // Up since the morning, for them to go to bed as ever
      const at = now - minuteOfDay + 8 * 60
      const { restedAt } = config.tiredness
      return {
        ...{ ...guest, doing: "reading", checksOut: day + 1 + (i % 2) },
        tired: { ...guest.tired, level: restedAt, at, isFalling: false },
        restless: { ...guest.restless, level: 0, at },
        ...(guest.craving && {
          craving: { ...guest.craving, level: 0, at },
        }),
      }
    })
  const storm = Object.entries(world.guestRooms).flatMap(([room, each]) =>
    each.closesOn === undefined ? [] : [[room, 0] as const],
  )
  return {
    ...{ ...game, guests, mud: [], pileUp: 0, goose: "gone" },
    step: stepsIn(now - config.startMinute, config),
    fire: { fed: now, work: 0 },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    power: { back: 0 },
    wind: { blows: 0, again: 0, over: 0 },
    visit: { served: 0 },
    stormHit: Object.fromEntries(storm),
    arrivals: { day, came: 0, due: [] },
    troubles: { ...game.troubles, day },
    paidUp: day - 1,
  }
}

/** Kevin Strand has just got into bed, half an hour before his first clock goes off. */
const alarms: Start = (world, options, config) => {
  const { hours } = config.troubles.alarms
  const day = config.troubles.fromDay
  const begins = hours[0].from - 30
  const state = laterDay(world, options, day, begins, config)
  const walkIn = createGame(world, options).guests.find(
    ({ wasHere }) => !wasHere,
  )
  const room = Object.keys(world.guestRooms).find(
    (each) => !state.guests.some((guest) => guest.room === each),
  )
  const spot = room && world.guestRooms[room].guestDestination
  const bed = room && spot && wayToBed(world, state.doors, room, spot, config)
  if (!walkIn || !room || !bed) return state
  const { nights, ...nature } = config.named.kevin
  const { rises, falls } = config.traits[nature.trait]
  const [{ tired, restless }] = state.guests
  const kevin: Guest = {
    ...{ ...walkIn, ...nature, named: "kevin", room, place: bed.down },
    ...{ plan: "stay", doing: "reading", wet: false, waited: 0 },
    ...{ cameOn: day, checksOut: day + nights },
    tired: { ...tired, rises: rises.from, falls: falls.from },
    restless,
  }
  return {
    ...state,
    guests: [...state.guests, kevin],
    keys: { ...state.keys, [room]: { kind: "guest", id: kevin.id } },
  }
}

const EVENTS: Readonly<Record<string, Start>> = { alarms }

/** A new game in which this event is about to begin, if there is one of that name. */
export const onDemand = (
  world: World,
  id: string | null,
  options: GameOptions,
  config: Config = CONFIG,
): GameState | undefined =>
  id !== null && Object.hasOwn(EVENTS, id)
    ? EVENTS[id](world, options, config)
    : undefined
