import { todayOf } from "@/src/sim/clock"
import { CONFIG, type NamedId } from "@/src/sim/config"
import type { SaidId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { settle } from "@/src/sim/settle"
import type {
  BeatId,
  CastId,
  CastMember,
  DeedId,
} from "@/src/sim/stories/memory"
import { beginBeat, dueOf } from "@/src/sim/stories/today"
import { startTalk } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"
import { morning } from "../downstairs"
import { ALL_REPAIRED, at, DAY, HOUR, minutesOf } from "../saturday"
import { awakeSince } from "../tired"

/*
 * What tests of stories share: an inn right as a beat begins, and what players do in it,
 * without walking there.
 */

type Start = Readonly<{
  /** What was done in the beats before it, each some days after the other. */
  past?: readonly (readonly [BeatId, ...DeedId[]])[]
  /** The rooms that others have. */
  rooms?: readonly string[]
  players?: Readonly<Record<string, Place>>
  /** On which day it is. */
  day?: number
}>

/** An inn on a day of a story at so many minutes after midnight, on which nothing else comes. */
export const innAt = (
  minutes: number,
  { past = [], rooms = [], players = { ann: world.desk }, day = 9 }: Start = {},
): GameState => {
  const inn = morning({ rooms, players, minutes: day * DAY + minutes })
  const [cameOn, checksOut] = [day - 1, day + 3]
  const beats = past.map(([beat, ...did], i) => ({
    ...{ beat, did, day: day - 2 * (past.length - i), over: true as const },
  }))
  return {
    ...inn,
    guests: inn.guests.map((guest) => ({
      ...{ ...guest, cameOn, checksOut, decided: day },
      alarm: checksOut * DAY + 8 * HOUR,
    })),
    arrivals: { ...inn.arrivals, day, due: [] },
    bookings: { ...inn.bookings, day },
    phone: { ...inn.phone, day, calls: [] },
    troubles: { ...inn.troubles, day, due: [], seen: [] },
    maid: { ...inn.maid, day },
    stormHit: ALL_REPAIRED.stormHit,
    goose: "gone",
    paidUp: day - 1,
    fire: { ...inn.fire, fed: day * DAY + minutes },
    ...(beats.length > 0 && { stories: { beats } }),
  }
}

/** The same as a beat begins. */
export const begun = (beat: BeatId, start: Start = {}): GameState => {
  const day = start.day ?? 9
  const from = dueOf(beat, day).at - day * DAY
  return beginBeat(world, innAt(from, start), beat, CONFIG)
}

export const namedIn = (
  { guests }: GameState,
  who: NamedId,
): Guest | undefined => guests.find(({ named }) => named === who)

export const beatIn = ({ stories }: GameState, id: BeatId) =>
  stories?.beats.find(({ beat }) => beat === id)

/** The last state of a game once something is so, which it must be within so many minutes. */
export const playedUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  within = 6 * 60,
  keep: (state: GameState) => GameState = (state) => state,
): GameState => {
  let state = start
  while (!isSo(state)) {
    if (minutesOf(state) > minutesOf(start) + within)
      throw new Error("It never came to that")
    state = keep(tick(world, state, {}))
  }
  return state
}

/** What it is so many minutes later. */
export const playedFor = (
  start: GameState,
  minutes: number,
  keep?: (state: GameState) => GameState,
): GameState =>
  playedUntil(
    start,
    (state) => minutesOf(state) >= minutesOf(start) + minutes,
    minutes + 1,
    keep,
  )

/** A player right beside a place, with nothing in hand and nobody to talk to. */
export const standingAt = (
  state: GameState,
  place: Guest["place"],
  who = state.players[0].id,
): GameState => ({
  ...state,
  players: state.players.map((player) => {
    if (player.id !== who) return player
    const { talk: _, ...rest } = player
    void _
    return { ...rest, place }
  }),
})

/** The state once a player has given an answer, as soon as they have been asked. */
export const answered = (
  state: GameState,
  choice: SaidId,
  who = state.players[0].id,
): GameState => {
  let now = state
  for (let i = 0; i < 60 * CONFIG.stepsPerSecond; i += 1) {
    now = tick(world, now, { [who]: { ...NO_INPUT, choice } })
    if (now.players.find(({ id }) => id === who)?.said?.choice === choice)
      return now
  }
  throw new Error(`Nobody could say ${choice}`)
}

/** Somebody at the desk who is given this room, by the player beside them. */
export const givenRoom = (
  state: GameState,
  guest: Guest,
  room: string,
): GameState => {
  const [{ id }] = state.players
  const beside = standingAt(state, guest.place)
  const keys = { ...state.keys, [room]: { kind: "player", id } as const }
  return startTalk(
    ...([{ ...beside, keys }, id, guest.id, state.step, CONFIG] as const),
  )
}

/** The same with one of them settled in a room, awake and at a book, at so many minutes. */
export const settledIn = (
  state: GameState,
  who: NamedId,
  room: string,
  minutes: number,
  change: Partial<Guest> = {},
): GameState => {
  const day = todayOf(state, CONFIG)
  const now = day * DAY + minutes
  const { id } = namedIn(state, who)!
  const guests = state.guests.map((guest): Guest => {
    if (guest.id !== id) return guest
    const { toTell: _, ...rest } = guest
    void _
    return {
      ...{ ...rest, room, plan: "stay", doing: "reading", walked: true },
      ...{ place: world.guestRooms[room].guestDestination, decided: day },
      ...{ waited: 0, busyUntil: now + HOUR, ...awakeSince(now - HOUR) },
      restless: { ...guest.restless, at: now },
      ...change,
    }
  })
  const keys = { ...state.keys, [room]: { kind: "guest", id } as const }
  return at({ ...state, guests, keys, luggage: {} }, now)
}

/** Somebody of a story who is no guest, if they are there. */
export const castIn = ({ stories }: GameState, who: CastId) =>
  stories?.cast?.find((each) => each.who === who)

/** The first player beside somebody whom they have just begun to talk to. */
export const talkedTo = (
  state: GameState,
  who: Readonly<{ place: Place }> & (Guest | CastMember),
): GameState => {
  const near = standingAt(state, who.place)
  const did = { kind: "talk", guest: "who" in who ? who.who : who.id } as const
  const stepped = [{ player: near.players[0], did: [did], worked: null }]
  const settled = settle(world, near, stepped, CONFIG)
  return { ...near, ...settled, step: near.step + 1 }
}
