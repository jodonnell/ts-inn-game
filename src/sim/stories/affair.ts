import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import type { ChoiceId } from "../dialogue"
import type { GameState } from "../state"
import type { World } from "../world"
import { answerBianca, stepBianca } from "./affairBianca"
import {
  AFTER_BEATS,
  answerAfter,
  stepAfter,
  unheardAfter,
} from "./affairAfter"
import { answerInMeeting, stepEndings } from "./affairEndings"
import { stepMeeting } from "./affairMeeting"
import type { Answer } from "./answers"
import { withCall, withoutCall } from "./calls"
import { withCue } from "./cast"
import { endBeat, underWay, withDeed } from "./deeds"
import type { StoryLineId } from "./lines"
import type { DeedId } from "./memory"
import type { Inn, StoryBeat } from "./story"
import { keepAll } from "./things"
import { comeIn } from "./visits"

/*
 * The affair of Gordon Pell, who sells conservatories and signs in under another name each
 * time, Bianca, who is his consultant, and Helen Pell, his wife, who has known for longer than
 * anybody thinks. What the two do is never seen or heard: his door is shut.
 */

const HOUR = 60

/** Whether somebody more could have a room that night. */
const hasRoom = ({ world, state, day, config }: Inn): boolean =>
  roomsFreeOn(world, state, day, config).length > 0

/** The events that bring too many, or decide who gets which room. */
const CROWDS = [
  ...["ostranders", "reservation", "double-booked", "vanished"],
  ...["nap-convention", "tour-bus"],
]

export const AFFAIR_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "affair-1", story: "affair", notWith: CROWDS, needs: hasRoom },
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    begins: ({ config }) => config.stories.fromDay,
    start: (world, state, config) =>
      withCue(
        comeIn(world, state, "smith", config, { toTell: "smithAsks" }),
        ...([
          "biancaComes",
          todayOf(state, config),
          config.stories.affair.bianca.comes,
        ] as const),
      ),
  },
  {
    ...{ id: "affair-2", story: "affair" },
    after: { beat: "affair-1", days: 2 },
    comes: { from: 18 * HOUR, to: 19 * HOUR },
    start: (_, state, config) =>
      withCall(state, "helenPhones", timeOf(state, config)),
    tryOut: { past: { "affair-2": [["affair-1"]] } },
  },
  {
    ...{ id: "affair-3", story: "affair", notWith: CROWDS, needs: hasRoom },
    after: { beat: "affair-2", days: 2 },
    comes: { from: 13 * HOUR, to: 15 * HOUR },
    start: (world, state, config) => {
      const { bianca, helen } = config.stories.affair
      const today = todayOf(state, config)
      const alarm =
        (today + 1) * MINUTES_PER_DAY + config.stories.affair.jonesWakes
      const come = comeIn(world, state, "jones", config, { alarm })
      const expected = withCue(come, "helenComes", today, helen.comes)
      return withCue(expected, "biancaComes", today, bianca.comes)
    },
    tryOut: {
      past: {
        "affair-3-lied": [
          ["affair-1", "paid"],
          ["affair-2", "lied"],
        ],
        "affair-3-hinted": [
          ["affair-1", "paid", "earringKept"],
          ["affair-2", "hinted"],
        ],
        "affair-3-told": [
          ["affair-1", "paid"],
          ["affair-2", "told"],
        ],
      },
    },
  },
  ...AFTER_BEATS,
]

/** What Helen Pell has been, on the phone, by what she was told there. */
const HELEN_WAS: Partial<Record<ChoiceId, DeedId>> = {
  nobodyByThatName: "lied",
  noGossip: "hinted",
  heWasHere: "told",
}

const toldOnPhone = (state: GameState, did: DeedId): GameState =>
  endBeat(
    withDeed(withoutCall(state, "helenPhones"), "affair-2", did),
    "affair-2",
  )

/** The state after an answer that has to do with it. */
export const answerInAffair = (
  world: World,
  state: GameState,
  answer: Answer,
  config: Config,
): GameState => {
  const { affair } = config.stories
  const { choice, guest, line } = answer
  const { step, rewards = [] } = state
  if (guest === "bianca") return answerBianca(state, answer)
  if (line === "smithAsks" && choice === "ofCourse") {
    const paid = { amount: affair.pay.silence, paidAt: step }
    return withDeed(
      { ...state, rewards: [...rewards, paid] },
      ...(["affair-1", "paid"] as const),
    )
  }
  if (line === "helenPhones") {
    const did = HELEN_WAS[choice]
    return did ? toldOnPhone(state, did) : state
  }
  const met = answerInMeeting(world, state, answer, config)
  return answerAfter(met, answer, config)
}

/** The state after somebody has given up phoning, as nobody has heard them out. */
export const unheardInAffair = (
  state: GameState,
  line: StoryLineId,
  config: Config,
): GameState =>
  line === "helenPhones"
    ? toldOnPhone(state, "hinted")
    : unheardAfter(state, line, config)

/** What of it goes on in a step that began with `before`. */
export const stepAffair = (
  world: World,
  before: GameState,
  given: GameState,
  config: Config,
): GameState => {
  const met = stepMeeting(world, given, config)
  const visited = stepBianca(world, met, config)
  const ended = stepEndings(world, before, visited, config)
  const state = stepAfter(world, before, ended, config)
  const now = timeOf(state, config)
  const smith = underWay(state, "affair-1")
  // All that is left of his visit is settled by the next evening.
  const until =
    smith && (smith.day + 1) * MINUTES_PER_DAY + config.stories.affair.settledBy
  return until !== undefined && now >= until
    ? endBeat(keepAll(state, ["earring"]), "affair-1")
    : state
}
