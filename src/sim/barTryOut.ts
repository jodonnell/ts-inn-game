import { bedOf, spotInBed } from "./beds"
import { CONFIG, type Config } from "./config"
import { MINUTES_PER_DAY, todayOf } from "./clock"
import { gameFrom } from "./laterDay"
import { isWorkday } from "./purposes"
import type { GameState, Guest } from "./state"
import { withAllIn } from "./triedOut"
import type { World } from "./world"

/*
 * A game that begins shortly before the bar opens, with a full inn: to try that out, as
 * laterDay.ts does it for the events that are drawn.
 */

/** How long before that it begins, in minutes of the clock. */
// 5 seconds
const BEFORE = 6

/**
 * An inn with somebody asleep in every room, who are all there to rest for a while yet.
 */
const withEveryRoomTaken = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  const checksOut = today + 2
  const alarm = checksOut * MINUTES_PER_DAY + config.wakeToCheckOut.to
  // Nothing of what else they were here for: no work, and no party the night before
  const there = state.guests.map(
    ({ worksHere: _, hungover: __, ...guest }): Guest => {
      void [_, __]
      return { ...{ ...guest, checksOut, alarm }, purpose: "rest" }
    },
  )
  const others = Object.keys(world.guestRooms).flatMap((room, i): Guest[] => {
    const bed = bedOf(world, room)
    if (!bed || there.some((guest) => guest.room === room)) return []
    const like = there[i % there.length]
    const look = 1 + ((like.look + 2 * i) % (config.arrivals.looks - 1))
    const place = spotInBed(bed, 0)
    return [{ ...like, id: `sleeper-${room}-1`, look, room, place }]
  })
  return {
    ...state,
    guests: [...there, ...others],
    keys: {
      ...state.keys,
      ...Object.fromEntries(
        others.map(({ id, room }) => [room, { kind: "guest", id } as const]),
      ),
    },
  }
}

/** Nobody has slept badly or gone out by then. */
const restedUntil = (guest: Guest, now: number): Guest => ({
  ...guest,
  tired: { ...guest.tired, level: 0, at: now, isFalling: false },
})

/** Nothing else goes wrong on that day. The day after, nobody has to be up early. */
export const firstBarNight = (
  world: World,
  {
    from = 0,
    ...options
  }: Readonly<{ seed: number; players: readonly string[]; from?: number }>,
  config: Config = CONFIG,
): GameState => {
  const { fromDay } = config.troubles
  let day = Math.max(from, fromDay)
  while (isWorkday({ purpose: "work" }, day + 1, config)) day += 1
  const begins = day * MINUTES_PER_DAY + config.bar.opens - BEFORE
  const evening = gameFrom(
    ...([world, options, begins] as const),
    (morning) => ({
      ...withEveryRoomTaken(world, morning, config),
      troubles: { ...morning.troubles, day },
      innOwns: [...morning.innOwns, "kitchen", "bar"],
      ...{ kitchen: { opensOn: day }, bar: { opensOn: day } },
    }),
    ...([config, withAllIn] as const),
  )
  const { behind, entrance } = world.rooms[world.bar!].markers
  return {
    ...evening,
    guests: evening.guests.map((guest) => restedUntil(guest, begins)),
    players: evening.players.map((player, i) => ({
      ...player,
      place: i === 0 ? behind : entrance,
    })),
  }
}
