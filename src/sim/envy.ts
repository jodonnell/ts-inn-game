import { isAsleep } from "./beds"
import { minutesIntoDay, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { canCall } from "./phone"
import { numberIn, randomBelow } from "./random"
import { distanceSquared } from "./reach"
import type { Call, GameState, Guest, Troubles } from "./state"
import { isDownstairs, isFetchingCoffee, isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * A day on which word gets around: a guest is brought a coffee, and whoever is awake next
 * door has smelled it and rings for one too, see phone.ts. So does who is next door to
 * them once they have theirs, and so on, a few times in a row at most. No room does so
 * twice on a day. It begins with one who rings for a coffee by themselves, once somebody
 * next door is awake. The state keeps, for each room that had a part in it, whose coffee it
 * envied. With the day it is over.
 */

type Envied = NonNullable<Troubles["envy"]>

/** Whether a coffee in one room is smelled in another: their doors are near each other. */
export const isNextDoor = (
  { guestRooms }: World,
  room: string,
  other: string,
  { troubles: { envy }, unitsPerTile }: Config,
): boolean =>
  room !== other &&
  distanceSquared(
    guestRooms[room].hallwayEntrance,
    guestRooms[other].hallwayEntrance,
  ) <=
    (envy.smellTiles * unitsPerTile) ** 2

/** The room whose coffee somebody in this one envies, or has envied today, if any. */
export const envyOf = (
  { troubles }: Pick<GameState, "troubles">,
  room: string | null,
): string | undefined =>
  room === null ? undefined : (troubles.envy?.[room] ?? undefined)

/**
 * How many in a row have rung by the one in this room, who is counted: none if they
 * have asked by themselves. It is Infinity if that goes round in a circle.
 */
export const inRowBy = (rooms: Envied, room: string): number => {
  const most = Object.keys(rooms).length
  let count = 0
  for (let at = rooms[room]; at; at = rooms[at]) {
    count += 1
    if (count > most) return Infinity
  }
  return count
}

/**
 * Whether somebody would like a coffee as soon as they hear of one: whoever is in the inn
 * and awake, but has none and asked for none, whether they drink any or not. If they are
 * down in the lobby or want something else first, they ring once they can.
 */
const wouldEnvy = (guest: Guest): boolean =>
  (guest.plan === "stay" ? !isAsleep(guest) : isDownstairs(guest)) &&
  !isFetchingCoffee(guest) &&
  guest.cup === undefined &&
  guest.wants?.what !== "coffee"

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "phone" | "troubles"
>

/** The rooms whose guests have been brought the coffee that they wanted in this step. */
const servedIn = (
  before: GameState["guests"],
  { guests }: Pick<GameState, "guests">,
): string[] =>
  before.flatMap(({ id, wants, room }) => {
    if (wants?.what !== "coffee" || room === null) return []
    const now = guests.find((guest) => guest.id === id)
    return now && !now.wants && isStayingOn(now) ? [room] : []
  })

type Changed = Pick<GameState, "phone" | "troubles">

/**
 * The same with somebody who rings for a coffee at once, whom somebody up next door would
 * envy it, if there is anyone like that and it isn't too late.
 */
const withFirst = (world: World, state: Around, config: Config): Changed => {
  const { guests, phone, troubles } = state
  const now = timeOf(state, config)
  if (minutesIntoDay(now, config) >= config.troubles.envy.until) return state
  const at = Math.floor(now)
  const others = guests.filter(wouldEnvy)
  const able = guests.filter(
    (guest) =>
      guest.craving !== undefined &&
      canCall(guest, { at }, now, config) &&
      !phone.calls.some(({ by }) => by === guest.id) &&
      others.some(({ room }) => isNextDoor(world, guest.room!, room!, config)),
  )
  if (able.length === 0) return state
  const { value, random } = randomBelow(phone.random, able.length)
  const { id: by, room } = able[value]
  // They want one also if the last who called did.
  const { last: _, ...rest } = phone
  void _
  const calls = [{ at, by, what: "coffee" } as const, ...phone.calls]
  return {
    phone: { ...rest, random, calls },
    troubles: { ...troubles, envy: { [room!]: null } },
  }
}

/** From now on, and until the next day, guests envy each other their coffee. */
export const beginEnvy = (_: World, state: GameState): GameState => ({
  ...state,
  troubles: { ...state.troubles, envy: {} },
})

/**
 * The same inn with all of its guests staying in that day, for some of them to be next door
 * to each other as it comes: only to try it out.
 */
export const stayInForEnvy = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  return {
    ...state,
    // Nobody else comes or calls that day.
    arrivals: { day: today, came: 0, due: [] },
    phone: { ...state.phone, day: today, calls: [] },
    guests: state.guests.map((each): Guest => {
      const { worksHere: _, hungover: __, ...guest } = each
      void [_, __]
      return {
        ...{ ...guest, purpose: "rest", decided: today },
        checksOut: Math.max(guest.checksOut, today + 1),
        craving: guest.craving ?? {
          ...{ level: 0, at: Math.floor(timeOf(state, config)) },
          rises: config.coffee.rises.from,
        },
      }
    }),
  }
}

/** The calls to come and who envies whom after a step, given the guests before it. */
export const stepEnvy = (
  world: World,
  before: GameState["guests"],
  state: Around,
  config: Config,
): Changed => {
  const { guests, phone, troubles } = state
  const { envy } = troubles
  if (!envy) return state
  const now = timeOf(state, config)
  const { inRow, rings } = config.troubles.envy
  let rooms = envy
  let { random, calls } = phone
  for (const room of servedIn(before, state)) {
    if (inRowBy(rooms, room) >= inRow) continue
    const callers = guests.filter(
      (guest) =>
        guest.room !== null &&
        !Object.hasOwn(rooms, guest.room) &&
        isNextDoor(world, room, guest.room, config) &&
        wouldEnvy(guest) &&
        !calls.some(({ by }) => by === guest.id),
    )
    for (const { id: by, room: theirs } of callers) {
      const drawn = numberIn(rings, random)
      random = drawn.random
      const at = Math.floor(now) + drawn.value
      const call: Call = { at, by, what: "coffee", envies: room }
      calls = [...calls, call].toSorted((one, other) => one.at - other.at)
      rooms = { [room]: null, ...rooms, [theirs!]: room }
    }
  }
  if (Object.keys(rooms).length === 0) return withFirst(world, state, config)
  if (rooms === envy) return state
  return {
    phone: { ...phone, random, calls },
    troubles: { ...troubles, envy: rooms },
  }
}
