import { canBeGiven } from "../openRooms"
import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, dayOf, timeOf, todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { LineId } from "../dialogue"
import { isTalkedTo } from "../standing"
import type { Call, GameState, Guest, Want } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { withCall, withoutCall } from "./calls"
import {
  asksAt,
  castOf,
  doing,
  enter,
  isDue,
  isLate,
  saying,
  walkMember,
  walkOut,
  withCue,
  withMember,
  withoutCue,
} from "./cast"
import { endBeat, hasDone, underWay, withDeed } from "./deeds"
import type { StoryLineId } from "./lines"
import type { BeatId, CueId, DeedId } from "./memory"
import { billed, putOut } from "./putOut"
import { settleDown, upAgain } from "./seated"
import type { StoryBeat } from "./story"
import { comeIn, guestCalled } from "./visits"

/*
 * What becomes of the Pells once it has come out, or hasn't: see affairEndings.ts. He thinks
 * that the inn is on his side, or she comes back by herself, or he has nowhere to go.
 */

const HOUR = 60

const hasRoom: StoryBeat["needs"] = ({ world, state, day, config }) =>
  roomsFreeOn(world, state, day, config).length > 0

/** Whether nobody has the room that he had. */
const hisIsFree: StoryBeat["needs"] = ({ world, state, day, config }) => {
  const { hisRoom } = state.stories ?? {}
  const free = roomsFreeOn(world, state, day, config)
  return hisRoom === undefined ? free.length > 0 : free.includes(hisRoom)
}

const FIRST_TWO = [
  ["affair-1", "paid"],
  ["affair-2", "lied"],
] as const
const SECRET = [...FIRST_TWO, ["affair-3", "secret"]] as const
const TOLD = [...FIRST_TWO, ["affair-3", "told"]] as const
const COLLIDED = [...FIRST_TWO, ["affair-3", "collided"]] as const

export const AFTER_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "affair-4-secret", story: "affair" },
    after: { beat: "affair-3", days: 3, did: "secret" },
    comes: { from: 17 * HOUR, to: 19 * HOUR },
    start: (_, state, config) =>
      withCall(state, "gordonBooks", timeOf(state, config)),
    tryOut: { past: { "affair-4-secret": SECRET } },
  },
  {
    ...{ id: "affair-5-secret", story: "affair" },
    after: { beat: "affair-4-secret", days: 4 },
    comes: { from: 10 * HOUR, to: 11 * HOUR },
    start: (_, state, config) =>
      withCall(state, "gordonOffers", timeOf(state, config)),
    tryOut: {
      past: { "affair-5-secret": [...SECRET, ["affair-4-secret", "kept"]] },
    },
  },
  {
    ...{ id: "affair-4-told", story: "affair", needs: hisIsFree },
    after: {
      ...{ beat: "affair-3", days: 3, did: "told" },
      or: { beat: "affair-5-secret", did: "told" },
    },
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    start: (world, state, config) => comeIn(world, state, "helenAlone", config),
    tryOut: { past: { "affair-4-told": TOLD } },
  },
  {
    ...{ id: "affair-5-told", story: "affair", needs: hasRoom },
    after: { beat: "affair-4-told", days: 4 },
    comes: { from: 13 * HOUR, to: 15 * HOUR },
    start: (world, state, config) => {
      const today = todayOf(state, config)
      const now = timeOf(state, config) - today * MINUTES_PER_DAY
      const { buyersApart } = config.stories.affair.after
      const free = roomsFreeOn(world, state, today, config).length - 1
      // As many as there are rooms for, one after the other
      return BUYERS.slice(0, Math.max(free, 0)).reduce(
        (all, { cue }, i) =>
          withCue(all, cue, today, now + (i + 1) * buyersApart),
        comeIn(world, state, "helenBusiness", config),
      )
    },
    tryOut: { past: { "affair-5-told": [...TOLD, ["affair-4-told"]] } },
  },
  {
    ...{ id: "affair-4-collided", story: "affair", needs: hasRoom },
    after: { beat: "affair-3", days: 2, did: "collided" },
    comes: { from: 13 * HOUR, to: 14 * HOUR },
    start: (world, state, config) => comeIn(world, state, "pell", config),
    tryOut: { past: { "affair-4-collided": COLLIDED } },
  },
  {
    ...{ id: "affair-5-collided", story: "affair" },
    after: { beat: "affair-4-collided", days: 2 },
    comes: { from: 18 * HOUR, to: 20 * HOUR },
    start: (world, state) => enter(world, state, "helen"),
    tryOut: {
      past: { "affair-5-collided": [...COLLIDED, ["affair-4-collided"]] },
    },
  },
]

const BUYERS = [
  { who: "buyerOne", cue: "buyerOneComes" },
  { who: "buyerTwo", cue: "buyerTwoComes" },
] as const satisfies readonly Readonly<{ who: NamedId; cue: CueId }>[]

/** The state in which he has been told yes or no, and comes the next day all the same. */
const booked = (state: GameState, did: DeedId, config: Config): GameState => {
  const known = withDeed(
    withoutCall(state, "gordonBooks"),
    ...(["affair-4-secret", did] as const),
  )
  const { brownComes } = config.stories.affair.after
  return withCue(known, "brownComes", todayOf(state, config) + 1, brownComes)
}

/** The state once he has asked for his alibi: she phones in the evening, whatever was said. */
const askedToLie = (state: GameState, config: Config): GameState => {
  const today = todayOf(state, config) * MINUTES_PER_DAY
  const { helenAsks } = config.stories.affair.after
  return withCall(
    ...([
      withoutCall(state, "gordonOffers"),
      ...(["helenAsksAgain", today + helenAsks] as const),
    ] as const),
  )
}

/** What she was told about that: he pays for it if he has said that he would. */
const answered = (state: GameState, did: DeedId, config: Config): GameState => {
  const { step, rewards = [] } = state
  const pays =
    did === "lied" && hasDone(state, "affair-5-secret", "took")
      ? [{ amount: config.stories.affair.after.lie, paidAt: step }]
      : []
  const known = withDeed(
    withoutCall(state, "helenAsksAgain"),
    ...(["affair-5-secret", did] as const),
  )
  return endBeat(
    {
      ...known,
      ...(pays.length > 0 && { rewards: [...rewards, ...pays] }),
    },
    "affair-5-secret",
  )
}

/** The state in which a guest goes by another name from now on, by what they know. */
const renamed = (
  state: GameState,
  who: NamedId,
  change: Partial<Guest>,
): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.named === who ? { ...guest, ...change } : guest,
  ),
})

const HELEN_WAS: Partial<Record<Answer["choice"], DeedId>> = {
  conference: "lied",
  heWasHereAll: "told",
  noGossip: "hinted",
}

/** What comes of what is said to them. */
export const answerAfter = (
  state: GameState,
  { line, choice }: Answer,
  config: Config,
): GameState => {
  if (line === "gordonBooks")
    return booked(state, choice === "keepBest" ? "kept" : "refused", config)
  if (line === "gordonOffers") {
    const took = withDeed(state, "affair-5-secret", "took")
    return askedToLie(choice === "takeSixty" ? took : state, config)
  }
  if (line === "helenAsksAgain")
    return answered(state, HELEN_WAS[choice] ?? "hinted", config)
  const her = castOf(state, "helen")
  if (line !== "helenForKeys" || !her) return state
  if (choice === "hereAreKeys") {
    const known = withDeed(state, "affair-5-collided", "keys")
    const goes = doing(known, her, "leaves")
    return renamed(goes, "pell", { named: "pellAlone" })
  }
  const known = withDeed(state, "affair-5-collided", "asleep")
  return doing(known, her, "comes")
}

/** The state after somebody has given up phoning. */
export const unheardAfter = (
  state: GameState,
  line: StoryLineId,
  config: Config,
): GameState => {
  if (line === "gordonBooks") return booked(state, "refused", config)
  if (line === "gordonOffers") return askedToLie(state, config)
  return line === "helenAsksAgain" ? answered(state, "hinted", config) : state
}

/** Whether no room was better that anybody could have given him that day. */
const isBest = (
  world: World,
  state: GameState,
  { id, room, cameOn }: Guest,
  { roomPrices }: Config,
): boolean => {
  if (room === null) return false
  const priceOf = (each: string) => roomPrices[each as keyof typeof roomPrices]
  return Object.keys(world.guestRooms).every((each) => {
    const isOthers = state.guests.some(
      (guest) =>
        guest.id !== id && guest.room === each && guest.cameOn < cameOn,
    )
    const isOpen = !isOthers && canBeGiven(world, state, each)
    return !isOpen || priceOf(each) <= priceOf(room)
  })
}

/** Mr. Brown: he looks at his room, and pays by which it is, if it was kept for him. */
const stepBrown = (
  world: World,
  before: GameState,
  given: GameState,
  config: Config,
): GameState => {
  const beat = underWay(given, "affair-4-secret")
  if (!beat) return given
  const isKept = beat.did.includes("kept")
  const who = isKept ? "brown" : "brownSulks"
  const state = isDue(given, "brownComes", config)
    ? comeIn(world, withoutCue(given, "brownComes"), who, config)
    : given
  const him = guestCalled(state, who)
  const isSettling =
    him?.plan === "stay" && !beat.did.some((did) => LOOKED.includes(did))
  if (him && isSettling) {
    const isHappy = isBest(world, state, him, config)
    const line: LineId = isHappy ? "brownIsPleased" : "brownIsHurt"
    const says = { line, since: state.step }
    const known = withDeed(
      ...([state, "affair-4-secret", isHappy ? "best" : "other"] as const),
    )
    return renamed(known, who, { says })
  }
  const was = guestCalled(before, who)
  const isPaid = was?.plan === "checkOut" && him?.plan === "leave"
  const bill = state.payments.findLast(({ guest }) => guest === him?.id)
  if (isPaid && bill && isKept && beat.did.includes("best")) {
    const amount = Math.round(
      (bill.fullPrice * config.stories.affair.after.morePercent) / 100,
    )
    const rewards = [...(state.rewards ?? []), { amount, paidAt: state.step }]
    return { ...state, rewards }
  }
  // Two days after the call, by when he has gone, or nearly
  const isOver =
    timeOf(state, config) >=
    (beat.day + 2) * MINUTES_PER_DAY + config.stories.affair.helen.over
  return isOver ? endBeat(state, "affair-4-secret") : state
}
const LOOKED: readonly DeedId[] = ["best", "other"]

/** The end of a beat on the day after it began, whoever is still there. */
const overNextDay = (
  state: GameState,
  id: BeatId,
  { stories: { affair } }: Config,
  now: number,
): GameState => {
  const beat = underWay(state, id)
  const until = beat && (beat.day + 1) * MINUTES_PER_DAY + affair.helen.over
  return until !== undefined && now >= until ? endBeat(state, id) : state
}

/** Helen by herself: in the room that he had she sleeps until late. */
const stepAlone = (state: GameState, config: Config): GameState => {
  const her = guestCalled(state, "helenAlone")
  const { hisRoom } = state.stories!
  if (her?.plan !== "stay" || her.wrong !== null || her.room !== hisRoom)
    return state
  const { sleepsUntil } = config.stories.affair.after
  return renamed(state, "helenAlone", {
    named: "helenRested",
    alarm: her.checksOut * MINUTES_PER_DAY + sleepsUntil,
    says: { line: "helenSeesRoom", since: state.step },
  })
}

/** Whom she brings on business. */
const stepBuyers = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  BUYERS.reduce(
    (now, { who, cue }) =>
      isDue(now, cue, config)
        ? comeIn(world, withoutCue(now, cue), who, config)
        : now,
    state,
  )

/** What he can't do himself. */
const WANTS: readonly Want[] = ["coffee", "sheets", "towel"]

/** Gordon Pell, who has never made a bed or a coffee: he rings for all of it. */
const stepPell = (state: GameState, config: Config): GameState => {
  const him = guestCalled(state, "pell")
  const { pellRings, ringsFrom, ringsUntil } = config.stories.affair.after
  const now = timeOf(state, config)
  const { phone } = state
  const today = dayOf(now, config)
  const minute = Math.floor(now) - today * MINUTES_PER_DAY
  const turn = Math.floor(now / pellRings)
  const before = Math.floor(
    timeOf({ ...state, step: state.step - 1 }, config) / pellRings,
  )
  if (
    him?.plan !== "stay" ||
    him.wants ||
    turn === before ||
    phone.day !== today ||
    minute < ringsFrom ||
    minute >= ringsUntil
  )
    return state
  if ([...phone.calls, phone.rings].some((call) => call?.by === him.id))
    return state
  const what = WANTS[turn % WANTS.length]
  const call: Call = { at: Math.floor(now) + 1, by: him.id, what }
  return {
    ...state,
    phone: {
      ...phone,
      calls: [...phone.calls, call].toSorted((a, b) => a.at - b.at),
    },
  }
}

/** What the two say in the lobby, by turns, until they have said it all. */
const TALK = [
  ...(["gordonTalks", "helenListens"] as const),
  ...(["gordonGoesOn", "helenGoesOn"] as const),
] as const satisfies readonly StoryLineId[]

/** Helen, who has come for his car keys, and him, if she has to wait for him. */
const stepKeys = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const beat = underWay(state, "affair-5-collided")
  if (!beat) return state
  const { keysAsked, gordonIsUp, talksEvery } = config.stories.affair.after
  const { latest } = config.stories
  const { players } = state
  const isMidnight = timeOf(state, config) >= (beat.day + 1) * MINUTES_PER_DAY
  const waits = beat.did.includes("asleep")
  const him = castOf(state, "gordon")
  const her = castOf(state, "helen")
  let now = state
  if (her && !isTalkedTo(players, "helen")) {
    if (her.does === "leaves") now = walkOut(world, now, her, config)
    else if (isMidnight)
      now = doing(
        ...([
          ...([now, upAgain(world, her), "leaves"] as const),
          him ? "helenDrivesHome" : undefined,
        ] as const),
      )
    else if (waits && her.does !== "sits")
      now = settleDown(world, now, her, "helenIsWaiting", config)
    else if (her.does === "comes") {
      const at = asksAt(world, config)
      const walked = walkMember(world, now, her, at, config)
      now = walked.state
      if (walked.isThere || isLate(now, her, latest, config)) {
        const there = castOf(now, "helen")!
        now = doing(now, there, "asks", "helenForKeys")
        const asks = castOf(now, "helen")!
        now = withMember(now, { ...asks, toTell: "helenForKeys" })
      }
    } else if (her.does === "asks" && isLate(now, her, keysAsked, config))
      now = doing(now, her, "leaves", "helenGivesUpKeys")
    else if (
      her.does === "sits" &&
      !him &&
      isLate(now, her, gordonIsUp, config)
    )
      now = wakeHim(world, now, config)
  }
  if (him && !isTalkedTo(players, "gordon")) {
    if (him.does === "leaves") return walkOut(world, now, him, config)
    if (isMidnight)
      return doing(now, upAgain(world, him), "leaves", "gordonDrivesBehind")
    if (him.does !== "sits")
      return settleDown(world, now, him, "gordonIsUp", config)
    const { step } = state
    const every = Math.round((talksEvery * 60 * config.stepsPerSecond) / 60)
    const turn = Math.floor((step - him.since) / every)
    const isTurn = turn > 0 && (step - him.since) % every === 0
    const line = TALK[turn - 1]
    const speaks = castOf(now, turn % 2 === 1 ? "gordon" : "helen")
    return isTurn && line && speaks ? saying(now, speaks, line) : now
  }
  return now
}

/** Him on his way down to her, from his room or wherever he is by now. */
const wakeHim = (world: World, state: GameState, config: Config): GameState => {
  const him = guestCalled(state, "pell")
  return him
    ? putOut(world, billed(state, him, config), him, {
        ...{ who: "gordon", does: "comes" },
      })
    : enter(world, state, "gordon")
}

/** Under which names he has a room that she wants to see some day. */
const HIS_NAMES: readonly Guest["named"][] = ["smith", "jones", "brown"]

/** What she needs for that is kept: which room was his. */
const withHisRoom = (state: GameState): GameState => {
  const him = state.guests.find(
    ({ named, room }) => room !== null && HIS_NAMES.includes(named),
  )
  const { stories } = state
  return him?.room && stories && stories.hisRoom !== him.room
    ? { ...state, stories: { ...stories, hisRoom: him.room } }
    : state
}

/** What of all that goes on in a step that began with `before`. */
export const stepAfter = (
  world: World,
  before: GameState,
  given: GameState,
  config: Config,
): GameState => {
  const now = timeOf(given, config)
  const seen = stepBrown(world, before, withHisRoom(given), config)
  const alone = stepAlone(seen, config)
  const buyers = stepBuyers(world, alone, config)
  const rung = stepPell(buyers, config)
  const keys = stepKeys(world, rung, config)
  // It is over once both have left.
  const left = keys.stories?.cast ? keys : endBeat(keys, "affair-5-collided")
  return NEXT_DAY.reduce((all, id) => overNextDay(all, id, config, now), left)
}
const NEXT_DAY: readonly BeatId[] = [
  ...(["affair-4-told", "affair-5-told", "affair-4-collided"] as const),
]
