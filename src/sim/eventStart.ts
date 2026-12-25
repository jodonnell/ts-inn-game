import { MINUTES_PER_DAY, stepsIn } from "./clock"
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

export const EVENTS = ["locked-in"] as const
export type EventId = (typeof EVENTS)[number]

export const isEvent = (name: string | null): name is EventId =>
  EVENTS.some((each) => each === name)

/** 10 AM, with a few guests up in their rooms who stay for some days yet. */
const MINUTE = 10 * 60

/** A quiet morning of the first later day, with all of the first days behind it. */
const laterMorning = (world: World, options: GameOptions): GameState => {
  const game = createGame(world, options)
  const day = CONFIG.troubles.fromDay
  const minutes = day * MINUTES_PER_DAY + MINUTE
  const { restedAt } = CONFIG.tiredness
  const awake = ({
    alarm: _,
    abed: __,
    hungover: ___,
    worksHere: ____,
    ...guest
  }: Guest): Guest => {
    void [_, __, ___, ____]
    return {
      ...{ ...guest, doing: "reading", purpose: "rest", decided: day },
      ...{ checksOut: day + 3, busyUntil: minutes + 60, wet: false },
      tired: { ...guest.tired, level: restedAt, at: minutes, isFalling: false },
      ...(guest.craving && {
        craving: { ...guest.craving, level: 0, at: minutes },
      }),
      restless: { ...guest.restless, level: 0, at: minutes },
    }
  }
  return {
    ...game,
    step: game.playFrom! + stepsIn(minutes - CONFIG.startMinute, CONFIG),
    guests: game.guests.filter(({ wasHere }) => wasHere).map(awake),
    mud: [],
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    // As if all of it had been drawn for the day already
    phone: { ...game.phone, day },
    arrivals: { day, came: 0, due: [] },
    troubles: { ...game.troubles, day },
  }
}

/** A game that begins a few seconds before an event does. */
export const startOfEvent = (
  world: World,
  event: EventId,
  options: GameOptions,
): GameState => {
  const morning = laterMorning(world, options)
  switch (event) {
    case "locked-in": {
      const { day } = morning.troubles
      const stuckAt = day * MINUTES_PER_DAY + MINUTE + 5
      return { ...morning, troubles: { ...morning.troubles, stuckAt } }
    }
  }
}
