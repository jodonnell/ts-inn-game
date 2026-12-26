import { MINUTES_PER_DAY, stepsIn, timeOf } from "../clock"
import type { Config } from "../config"
import { DIALOGUE } from "../dialogue"
import { isOnPhone } from "../phone"
import type { GameState, Phone } from "../state"
import { isAsked } from "../talking"
import type { World } from "../world"
import { callerIdOf, isStoryCaller, openingOf } from "./callers"
import type { StoryLineId } from "./lines"
import type { StoryCall } from "./memory"

/*
 * Those who phone the desk from outside in a story. They do as those do whose shoe was found,
 * see stepShoe.ts: they wait for a free line, and try again if nobody hears them out, but
 * not for ever. What is said to them is up to their story, and so is what nobody said.
 */

/** The state with somebody who is to phone, from this step on or a minute of the game. */
export const withCall = (
  state: GameState,
  line: StoryLineId,
  ringsAt: number,
): GameState =>
  state.stories
    ? {
        ...state,
        stories: {
          ...state.stories,
          calls: [
            ...(state.stories.calls ?? []).filter((each) => each.line !== line),
            { line, ringsAt: Math.floor(ringsAt) },
          ],
        },
      }
    : state

const withCalls = (
  state: GameState,
  change: (call: StoryCall) => readonly StoryCall[],
): GameState => {
  const { calls = [], ...stories } = state.stories ?? { beats: [] }
  const left = calls.flatMap(change)
  return {
    ...state,
    stories: { ...stories, ...(left.length > 0 && { calls: left }) },
  }
}

/** The state without one of them, who has been heard out. */
export const withoutCall = (state: GameState, line: StoryLineId): GameState =>
  withCalls(state, (call) => (call.line === line ? [] : [call]))

type OnLine = Pick<GameState, "phone" | "players">

/** Whose call rings, or who is on the phone, by their first line. */
const onLineIn = ({ phone, players }: OnLine): StoryLineId | undefined => {
  const talking = players.find(({ talk }) => talk && isStoryCaller(talk.guest))
  const id = phone.rings?.by ?? talking?.talk?.guest
  return id !== undefined && isStoryCaller(id) ? openingOf(id) : undefined
}

/**
 * The state after a step of the calls, and who has given up in it, as nobody has heard them
 * out for the last time.
 */
export const stepCalls = (
  world: World,
  before: GameState,
  after: GameState,
  config: Config,
): Readonly<{ state: GameState; gaveUp: readonly StoryLineId[] }> => {
  if (!after.stories?.calls) return { state: after, gaveUp: [] }
  const { step } = after
  const { tries, again, until } = config.stories.calls
  const now = timeOf(after, config)
  const { rings, ...silent }: Phone = after.phone
  const isOver =
    rings !== undefined &&
    isStoryCaller(rings.by) &&
    step >= rings.since + stepsIn(config.phone.ringMinutes, config)
  const heard = isOver ? { ...after, phone: silent } : after
  // Who only has something to say has been heard out once they have.
  const said = heard.players.reduce((state, { talk }) => {
    const isHeard =
      talk !== undefined &&
      isStoryCaller(talk.guest) &&
      DIALOGUE[talk.line].choices.length === 0 &&
      isAsked(talk, step, config)
    return isHeard ? withoutCall(state, openingOf(talk.guest)) : state
  }, heard)
  const wasOn = onLineIn(before)
  const isOn = onLineIn(said)
  const gaveUp: StoryLineId[] = []
  const isLate =
    now >= Math.floor(now / MINUTES_PER_DAY) * MINUTES_PER_DAY + until
  const missed = withCalls(said, (call) => {
    if (call.line === isOn) return [call]
    const times = (call.missed ?? 0) + (call.line === wasOn ? 1 : 0)
    if (times >= tries || !world.phone || (isLate && now >= call.ringsAt)) {
      gaveUp.push(call.line)
      return []
    }
    return call.line === wasOn
      ? [{ ...call, missed: times, ringsAt: Math.floor(now) + again }]
      : [call]
  })
  const { phone, players, guests, stories } = missed
  const isFree =
    !phone.rings &&
    !players.some(isOnPhone) &&
    !guests.some(({ onCall, plan }) => onCall || plan === "wait")
  const next = stories?.calls?.find(({ ringsAt }) => now >= ringsAt)
  return {
    state:
      isFree && next
        ? {
            ...missed,
            phone: {
              ...phone,
              rings: { by: callerIdOf(next.line), since: step },
            },
          }
        : missed,
    gaveUp,
  }
}
