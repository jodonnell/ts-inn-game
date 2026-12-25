import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { wayToBed } from "./beds"
import { CONFIG } from "./config"
import {
  createGame,
  type GameOptions,
  type GameState,
  type Guest,
} from "./state"
import type { World } from "./world"

/*
 * Games that begin right before an event of a later day, for trying it out in a
 * development build, with `?event=` and its name, and in tests.
 */

export const EVENTS = ["broken-bed"] as const
export type EventId = (typeof EVENTS)[number]

export const isEvent = (name: string | null): name is EventId =>
  EVENTS.some((each) => each === name)

/** So many minutes before midnight. */
// 6 seconds
const BEFORE = 10

/** Late on the first later day, with all of the first days behind it, and everybody asleep. */
const laterNight = (world: World, options: GameOptions): GameState => {
  const game = createGame(world, options)
  const day = CONFIG.troubles.fromDay
  const now = (day + 1) * MINUTES_PER_DAY - BEFORE
  const asleep = ({
    alarm: _,
    hungover: __,
    worksHere: ___,
    ...guest
  }: Guest): Guest => {
    void [_, __, ___]
    const from = world.guestRooms[guest.room!].guestDestination
    const way = wayToBed(world, game.doors, guest.room!, from, CONFIG)!
    return {
      ...{ ...guest, doing: "sleeping", abed: true, purpose: "rest" },
      ...{ decided: day, checksOut: day + 3, wet: false, place: way.down },
      tired: {
        ...{ ...guest.tired, level: CONFIG.tiredness.full },
        ...{ at: now, isFalling: true },
      },
      ...(guest.craving && {
        craving: { ...guest.craving, level: 0, at: now },
      }),
      restless: { ...guest.restless, level: 0, at: now },
    }
  }
  const closed = Object.entries(world.guestRooms).flatMap(
    ([room, { closesOn }]) => (closesOn === undefined ? [] : [room]),
  )
  return {
    ...game,
    step: game.playFrom! + stepsIn(now - CONFIG.startMinute, CONFIG),
    guests: game.guests.filter(({ wasHere }) => wasHere).map(asleep),
    mud: [],
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    fire: { fed: now, work: 0 },
    // The storm has been, and all of it is mended
    stormHit: Object.fromEntries(closed.map((room) => [room, 0])),
    // As if all of it had been drawn for the day already
    phone: { ...game.phone, day },
    arrivals: { day, came: 0, due: [] },
    maid: { ...game.maid, day },
    troubles: { ...game.troubles, day },
  }
}

/** A game that begins a few seconds before an event does. */
export const startOfEvent = (
  world: World,
  event: EventId,
  options: GameOptions,
): GameState => {
  const night = laterNight(world, options)
  switch (event) {
    case "broken-bed": {
      const bedAt = (night.troubles.day + 1) * MINUTES_PER_DAY
      return { ...night, troubles: { ...night.troubles, bedAt } }
    }
  }
}
