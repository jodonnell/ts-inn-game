import { roomsFreeOn } from "../arrivals"
import { isAsleep } from "../beds"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { isInSuite } from "../intruding"
import type { GameState, Guest } from "../state"
import { roomAt, type World } from "../world"
import { withCall, withoutCall } from "./calls"
import type { StoryLineId } from "./lines"
import type { DeedId } from "./memory"
import type { ChoiceId } from "../dialogue"
import type { Answer } from "./answers"
import {
  asksAt,
  besideOf,
  castOf,
  cueAt,
  doing,
  enter,
  isDue,
  isLate,
  saying,
  walkMember,
  walkOut,
  withCue,
  withoutCue,
} from "./cast"
import { keepAll, withThing } from "./things"
import { endBeat, underWay, withDeed } from "./deeds"
import type { Inn, StoryBeat } from "./story"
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
  state: GameState,
  { choice, line }: Answer,
  { stories: { affair } }: Config,
): GameState => {
  const { step, rewards = [] } = state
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
  return state
}

/** The state after somebody has given up phoning, as nobody has heard them out. */
export const unheardInAffair = (
  state: GameState,
  line: StoryLineId,
): GameState => (line === "helenPhones" ? toldOnPhone(state, "hinted") : state)

/** Gordon Pell, under whichever name he is there. */
const gordonIn = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ named }) => named === "smith")

/** Whether he is up in his room, for who comes to see him. */
const isAtHome = (world: World, state: GameState): boolean => {
  const him = gordonIn(state)
  return (
    him?.room != null &&
    him.plan === "stay" &&
    !isAsleep(him) &&
    isInSuite(world, him.room, him.place)
  )
}

/**
 * Bianca a step further: she asks for him at the desk, goes up, and leaves after a while. If
 * he isn't there, awake, she leaves at once, from wherever she is.
 */
const stepBianca = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { bianca } = config.stories.affair
  if (isDue(state, "biancaComes", config)) {
    const now = withoutCue(state, "biancaComes")
    // As it was night meanwhile, she doesn't come at all.
    const isTooLate =
      timeOf(state, config) >= cueAt(state, "biancaComes")! + bianca.within
    return isTooLate ? now : enter(world, now, "bianca")
  }
  const her = castOf(state, "bianca")
  if (!her) return state
  const isHome = isAtHome(world, state)
  switch (her.does) {
    case "comes": {
      const at = asksAt(world, config)
      const walked = walkMember(world, state, her, at, config)
      const isStuck = isLate(state, her, config.stories.latest, config)
      if (!walked.isThere && !isStuck) return walked.state
      const now = castOf(walked.state, "bianca")!
      return doing(walked.state, now, "asks", "biancaArrives")
    }
    case "asks":
      if (!isLate(state, her, bianca.asks, config)) return state
      return isHome
        ? doing(state, her, "goesUp")
        : doing(state, her, "leaves", "biancaNoShow")
    case "goesUp": {
      const isStuck = isLate(state, her, config.stories.latest, config)
      if (!isHome || isStuck) return doing(state, her, "leaves", "biancaNoShow")
      const { guestDestination } = world.guestRooms[gordonIn(state)!.room!]
      const at = besideOf(world, guestDestination, config) ?? guestDestination
      const walked = walkMember(world, state, her, at, config)
      return walked.isThere
        ? doing(walked.state, castOf(walked.state, "bianca")!, "visits")
        : walked.state
    }
    case "visits":
      return isHome && !isLate(state, her, bianca.stays, config)
        ? state
        : doing(withThing(state, "earring", her.place, config), her, "leaves")
    case "leaves": {
      const isDown = roomAt(world, her.place) === roomAt(world, world.desk)
      const now =
        isDown && !her.says ? saying(state, her, "biancaLeaves") : state
      return walkOut(world, now, castOf(now, "bianca")!, config)
    }
  }
}

/** What of it goes on in a step. */
export const stepAffair = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const state = stepBianca(world, before, config)
  const now = timeOf(state, config)
  const smith = underWay(state, "affair-1")
  // All that is left of his visit is settled by the next evening.
  const until =
    smith && (smith.day + 1) * MINUTES_PER_DAY + config.stories.affair.settledBy
  return until !== undefined && now >= until
    ? endBeat(keepAll(state, ["earring"]), "affair-1")
    : state
}
