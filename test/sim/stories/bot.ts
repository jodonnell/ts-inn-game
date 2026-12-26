import { roomsFreeOn } from "@/src/sim/arrivals"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { awaitedFrom } from "@/src/sim/stories/beats"
import { STORY_BEATS } from "@/src/sim/stories/list"
import type { DeedId, BeatId, PastBeat } from "@/src/sim/stories/memory"
import { isOfStory } from "@/src/sim/stories/lines"
import { CASE, isBehindWardrobe, SUITCASE } from "@/src/sim/stories/suitcase"
import { handOver } from "@/src/sim/stories/things"
import { choicesFor, startTalk } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"
import { at, DAY, minutesOf } from "../saturday"
import { beatIn, begun, castIn, standingAt, talkedTo } from "./playing"

/*
 * A player of the stories who always does the same, to see that each way through them comes to
 * an end. It is wherever it has to be at once, and skips the hours in which nothing of a story
 * goes on, but for a while after each: so all that anybody walks or says is played.
 */

export type Bot = Readonly<{
  /** Which answer it gives, of those there are: -1 is the last. Without it, it gives none. */
  picks?: number
  /** Whether it gives rooms to those who come to the desk. */
  gives?: boolean
  /** Whether it leaves the game for good as soon as it is asked something, other than for a room. */
  dropsOut?: boolean
  /** In which beat it looks behind the wardrobe for what Ida Thripp has left there. */
  finds?: BeatId
  /** and which answer it gives about what is in it. */
  opens?: number
}>
export const botOf = (bot: Bot) => bot

/** So much of the time is played in a quiet hour, in minutes, and so much left out. */
const [PLAYED, SKIPPED] = [1, 44]

/** Whether a line has somebody stop until it is answered, which it can't go without for long. */
const isHeldBy = (line: LineId) =>
  isOfStory(line) && (DIALOGUE[line].isStopped || DIALOGUE[line].isByPhone)

/** Whether something of a story goes on right now, which can't be left out. */
const isBusy = ({ stories, players, phone, guests, wedding }: GameState) =>
  stories?.cast?.some(({ does }) => does !== "sits" && does !== "visits") ||
  players.some(({ talk }) => talk && isHeldBy(talk.line)) ||
  phone.rings !== undefined ||
  guests.some(({ plan }) => plan === "comeIn") ||
  // What it goes through is each done in one step, which mustn't be left out.
  wedding !== null

/** What it does before a step, by being beside whoever it is about. */
export const acted = (
  state: GameState,
  { picks, gives, finds }: Bot,
): GameState => {
  const [player] = state.players
  if (player.talk || player.away || player.inBed !== undefined) return state
  const { id } = player
  const waiting = state.guests.find(
    ({ plan, answer }) => plan === "wait" && answer !== "told",
  )
  const room = roomsFreeOn(world, state, todayOf(state, CONFIG), CONFIG)[0]
  if (gives && waiting && room) {
    const beside = standingAt(state, waiting.place)
    const keys = { ...state.keys, [room]: { kind: "player", id } as const }
    const talks = { ...beside, keys }
    return tick(
      ...([
        world,
        startTalk(talks, id, waiting.id, state.step, CONFIG),
      ] as const),
      {},
    )
  }
  const panel = state.stories?.ida?.room
  if (finds && panel && beatIn(state, finds)) {
    const about = { id: SUITCASE, room: panel } as const
    const find = { ...about, kind: "findThing" } as const
    if (isBehindWardrobe(state, panel))
      return handOver(state, find, id, state.step, CONFIG)
    if (Object.hasOwn(state.keepsakes, SUITCASE) && !castIn(state, "ida")) {
      const keep = { kind: "keepThing", id: SUITCASE } as const
      return handOver(state, keep, id, state.step, CONFIG)
    }
  }
  if (picks === undefined) return state
  if (state.phone.rings)
    return takeCall(standingAt(state, world.desk), id, state.step)
  const asks =
    state.stories?.cast?.find(
      ({ toTell }) => toTell && DIALOGUE[toTell].choices.length > 0,
    ) ?? state.guests.find(({ toTell, plan }) => toTell && plan === "stay")
  return asks ? talkedTo(state, asks) : state
}

/** What it says, once it can. */
export const inputOf = (state: GameState, bot: Bot): PlayerInput => {
  const { dropsOut, opens } = bot
  const [{ talk, away }] = state.players
  const isAsked =
    talk &&
    isOfStory(talk.line) &&
    state.guests.every(({ id, plan }) => id !== talk.guest || plan !== "wait")
  if (away || (dropsOut && isAsked)) return { ...NO_INPUT, away: "forGood" }
  const picks = talk?.guest === CASE ? opens : bot.picks
  if (picks === undefined || !talk || !isOfStory(talk.line)) return NO_INPUT
  const choice = choicesFor(world, state, talk).at(picks)?.id
  return choice ? { ...NO_INPUT, choice } : NO_INPUT
}

/** The beat played by it until it is over, and what the states were as it did something. */
const played = (start: GameState, beat: BeatId, bot: Bot) => {
  const states = [start]
  let state = start
  let quietSince = minutesOf(start)
  while (!beatIn(state, beat)!.over) {
    const now = minutesOf(state)
    if (now > minutesOf(start) + 5 * DAY)
      throw new Error(`${beat} never ended: ${JSON.stringify(state.stories)}`)
    if (isBusy(state)) quietSince = now
    if (now > quietSince + PLAYED) {
      state = at(state, now + SKIPPED)
      quietSince = now + SKIPPED
    }
    const ready = acted(state, bot)
    const [{ id }] = ready.players
    state = tick(world, ready, { [id]: inputOf(ready, bot) })
    if (state.step % 4001 === 0) states.push(state)
  }
  return { state, states: [...states, state] }
}

/**
 * A story from its first beat to its last, each played in an inn of its own, by what was done
 * in those before it, from `first` on if that has been already.
 */
export const playedThrough = (
  story: string,
  bot: Bot,
  rooms: readonly string[] = [],
  players: Readonly<Record<string, Place>> = { ann: world.desk },
  first: readonly PastBeat[] = [],
): Readonly<{ past: readonly PastBeat[]; states: readonly GameState[] }> => {
  const beats = STORY_BEATS.filter((each) => each.story === story)
  let past = first
  let states: readonly GameState[] = []
  for (;;) {
    const next = beats.find((beat) =>
      past.length === 0
        ? !beat.after
        : awaitedFrom(beat, past, undefined as never) !== null && beat.after,
    )
    if (!next) return { past, states }
    const before = past.map(
      ({ beat, did }) => [beat, ...did] as readonly [BeatId, ...DeedId[]],
    )
    const day = 9 + 2 * past.length
    const start = begun(next.id, { past: before, rooms, players, day })
    const done = played(start, next.id, bot)
    past = done.state.stories!.beats
    states = [...states, ...done.states]
  }
}
