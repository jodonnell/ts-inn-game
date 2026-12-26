import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { moneyOf, withCost } from "../money"
import { distanceSquared } from "../reach"
import { isTalkedTo } from "../standing"
import type { GameState } from "../state"
import { isStuck } from "../walking"
import { turnAtDesk } from "../ways"
import { roomAt, type Place, type World } from "../world"
import type { Answer } from "./answers"
import {
  asksAt,
  castOf,
  doing,
  enter,
  isLate,
  walkMember,
  walkOut,
  withMember,
} from "./cast"
import { beatOf, underWay, withDeed } from "./deeds"
import { isRemembered, isTaxiBroken, wasHelped } from "./dotSoFar"
import { HINTS, nextBeatOf } from "./hints"
import type { StoryLineId } from "./lines"
import type { CastMember } from "./memory"
import { isJust, isVisitTime, overNextDay } from "./suits"
import { comeIn, guestCalled, renamed } from "./visits"

/*
 * Dot Marsh, 61, who drives the only taxi. On some mornings on which a guest leaves she comes
 * in, leans on the desk and says what she has seen of whatever comes next: see hints.ts. What
 * she is told herself gets around. She is no guest until her last ride: see dotBeats.ts.
 */

const BEATS = ["dot-1", "dot-2", "dot-3"] as const

/** Where she leans on the desk: well away from where guests wait to be served. */
export const leansAt = (world: World, config: Config): Place => {
  const { desk } = world
  const room = roomAt(world, desk)
  const turn = turnAtDesk(world) ?? desk
  const tile = config.unitsPerTile
  const spots = [3, -3, 4, -4, 2, -2].map((by) => ({
    ...{ ...desk, x: desk.x + by * tile },
  }))
  const { x, width } = world.rooms[room]
  const free = spots.find(
    (spot) =>
      spot.x > x &&
      spot.x < x + width &&
      !isStuck(spot, world.rooms[room], config) &&
      distanceSquared(spot, turn) > (1.5 * tile) ** 2,
  )
  return free ?? asksAt(world, config)
}

/** What she has to say about her taxi, by what there is to help her with. */
const askForHelp = (state: GameState, config: Config): StoryLineId => {
  const isPoor = moneyOf(state) < config.stories.dot.repair
  if (state.handyman?.here)
    return isPoor ? "dotIsBrokePoorLyle" : "dotIsBrokeLyle"
  return isPoor ? "dotIsBrokePoor" : "dotIsBroke"
}

/** What she says at the desk, by what she is there for. */
const lineOf = (
  world: World,
  state: GameState,
  config: Config,
): StoryLineId => {
  if (underWay(state, "dot-1"))
    return beatOf(state, "affair-1") ? "dotAsksOfHat" : "dotAsksOfOther"
  if (isTaxiBroken(state, todayOf(state, config)))
    return askForHelp(state, config)
  if (underWay(state, "dot-3")) {
    const { did } = beatOf(state, "dot-2")!
    if (did.includes("lent")) return "dotPaysMoney"
    return wasHelped(state) ? "dotPaysInKind" : "dotBringsOther"
  }
  const next = nextBeatOf(world, state, config)
  return next ? HINTS[next] : "dotIsQuiet"
}

/** The state once she is at the desk, and has begun to talk. */
const leanOn = (
  world: World,
  state: GameState,
  her: CastMember,
  config: Config,
): GameState => {
  const line = lineOf(world, state, config)
  const now = doing(state, her, "asks", line)
  const there = withMember(now, { ...castOf(now, "dot")!, toTell: line })
  if (line !== "dotPaysMoney") return there
  const { rewards = [], step } = there
  const paid = { amount: config.stories.dot.repair, paidAt: step }
  return { ...there, rewards: [...rewards, paid] }
}

/** Her, from the street to the desk and back. */
const stepHer = (world: World, state: GameState, config: Config): GameState => {
  const her = castOf(state, "dot")
  if (!her || isTalkedTo(state.players, "dot")) return state
  if (her.does === "leaves") return walkOut(world, state, her, config)
  if (her.does === "comes") {
    const walked = walkMember(world, state, her, leansAt(world, config), config)
    const isThere =
      walked.isThere || isLate(state, her, config.stories.latest, config)
    const now = walked.state
    return isThere ? leanOn(world, now, castOf(now, "dot")!, config) : now
  }
  const { leans, waits } = config.stories.dot
  const isBroken = isTaxiBroken(state, todayOf(state, config))
  const stays = isBroken ? waits : leans
  if (her.toTell === undefined || isLate(state, her, stays, config))
    return doing(state, her, "leaves")
  const line = isBroken ? askForHelp(state, config) : her.toTell
  return line === her.toTell
    ? state
    : withMember(state, { ...her, toTell: line })
}

/** Whether she drives by on a day at all: on three in a week, as good as by chance. */
const isHerDay = (state: GameState, day: number, config: Config): boolean => {
  if (!beatOf(state, "dot-1")?.over || beatOf(state, "dot-4")) return false
  if (BEATS.some((id) => underWay(state, id))) return false
  const broke = beatOf(state, "dot-2")
  const isGone =
    broke !== undefined &&
    !wasHelped(state) &&
    day <= broke.day + config.stories.dot.goneFor
  return !isGone && (day * 5) % 7 < 3
}

/** The state with her on her way in, if a guest leaves on such a morning. */
const stepMorning = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.guests.some(({ plan }) => plan === "leave")) return state
  const today = todayOf(state, config)
  const minute = timeOf(state, config) - today * MINUTES_PER_DAY
  if (minute >= config.stories.dot.until || state.stories?.dotOn === today)
    return state
  if (!isHerDay(state, today, config) || castOf(state, "dot")) return state
  const come = enter(world, state, "dot")
  return { ...come, stories: { ...come.stories!, dotOn: today } }
}

/** Those who check out while the taxi doesn't drive are late for their trains, and mind. */
const stepTrains = (state: GameState, config: Config): GameState => {
  if (!isTaxiBroken(state, todayOf(state, config))) return state
  const isLateNow = ({ plan, noTaxi }: GameState["guests"][number]) =>
    plan === "checkOut" && !noTaxi
  return state.guests.some(isLateNow)
    ? {
        ...state,
        guests: state.guests.map((guest) =>
          isLateNow(guest) ? { ...guest, noTaxi: true } : guest,
        ),
      }
    : state
}

/** The state after an answer to her, if it was one. */
export const answerInDot = (
  state: GameState,
  { choice }: Answer,
  config: Config,
): GameState => {
  if (choice === "tellDot" && underWay(state, "dot-1"))
    return withDeed(state, "dot-1", "dotTold")
  if (underWay(state, "dot-2") && !wasHelped(state)) {
    if (choice === "lendMoney")
      return withDeed(
        withCost(state, config.stories.dot.repair),
        ...(["dot-2", "lent"] as const),
      )
    if (choice === "lyleCanLook") return withDeed(state, "dot-2", "lyleMends")
  }
  if (choice === "onTheHouse" && underWay(state, "dot-4"))
    return renamed(withDeed(state, "dot-4", "onTheHouse"), "dotGuest", {
      named: "dotFree",
    })
  return state
}

/** What of all that goes on in a step. */
export const stepDot = (
  world: World,
  given: GameState,
  config: Config,
): GameState => {
  if (!given.stories) return given
  const state = stepHer(
    world,
    stepTrains(stepMorning(world, given, config), config),
    config,
  )
  const { asks, fares } = config.stories.dot
  const her = guestCalled(state, "dotGuest")
  const isEvening = her?.room && isJust(state, asks, config)
  const told = isEvening
    ? renamed(state, "dotGuest", { toTell: "dotAsksPrice" })
    : state
  const over = [...BEATS, "dot-4" as const].reduce(
    (now, id) => overNextDay(now, id, config),
    told,
  )
  // Her niece drives now, and brings one more every week.
  const last = beatOf(over, "dot-4")
  return last &&
    isRemembered(over) &&
    isVisitTime(over, last.day, fares, config) &&
    roomsFreeOn(world, over, todayOf(over, config), config).length > 0
    ? comeIn(world, over, "dotsFare", config)
    : over
}
