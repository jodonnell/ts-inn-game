import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import { without } from "../loose"
import { pieceOf } from "../luggage"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import type { World } from "../world"
import type { Answer } from "./answers"
import { castOf, doing, isLate, walkOut, withMember } from "./cast"
import { beatOf, underWay, withDeed } from "./deeds"
import type { StoryLineId } from "./lines"
import type { BeatId } from "./memory"
import { cluesOf, roomOfPanel } from "./panel"
import { putOut } from "./putOut"
import { settleDown, upAgain } from "./seated"
import type { StoryBeat, StoryStep } from "./story"
import {
  answerInCase,
  isCaseMissing,
  keepCase,
  stepCaseAtDesk,
  SUITCASE,
  withDayOfCase,
} from "./suitcase"
import { CROWDS, hasRooms, overNextDay } from "./suits"
import { comeIn, guestCalled, renamed } from "./visits"

/*
 * Ida Thripp, who is 78 and left something at the inn in 1987. On each visit she remembers a
 * little more of the room in which it was: see panel.ts. Whoever looks there finds it from the
 * first one on, see suitcase.ts, and once she has it, she is off.
 */

const HOUR = 60

const VISITS = {
  "ida-1": { who: "idaFirst", has: "idaHasCup" },
  "ida-2": { who: "idaAgain", has: "idaHasShoe" },
  "ida-3": { who: "idaKnowing", has: "idaHasHat" },
} as const satisfies Partial<
  Record<BeatId, Readonly<{ who: NamedId; has: StoryLineId }>>
>
type VisitId = keyof typeof VISITS
const VISIT_IDS = ["ida-1", "ida-2", "ida-3"] as const

/** All that she goes by, as long as she hasn't got it, and once she has. */
const SEARCHING: readonly NamedId[] = [
  ...(["idaFirst", "idaAgain", "idaKnowing", "idaRegular"] as const),
]
const HAPPY: readonly NamedId[] = ["idaPacked", "idaLight"]

/** The state in which it is behind the wardrobe of an open room. */
const withPanel = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { stories = { beats: [] } } = state
  const room = roomOfPanel(world, state, config)
  if (stories.ida?.room === room || stories.ida?.case) return state
  return { ...state, stories: { ...stories, ida: { ...stories.ida, room } } }
}

/** What she remembers on a visit. */
const clueOf = (
  world: World,
  state: GameState,
  visit: VisitId,
  config: Config,
): StoryLineId => {
  if (visit === "ida-3") return "idaKnowsRoom"
  const { isNear, isSunny } = cluesOf(world, state.stories!.ida!.room, config)
  if (visit === "ida-1") return isNear ? "idaHeardPhone" : "idaHeardNothing"
  return isSunny ? "idaSawSun" : "idaSawNoSun"
}

const startVisit =
  (visit: VisitId): StoryBeat["start"] =>
  (world, given, config) => {
    const state = withPanel(world, given, config)
    return comeIn(world, state, VISITS[visit].who, config, {
      toTell: clueOf(world, state, visit, config),
    })
  }

const visit = (
  id: VisitId,
  past: readonly StoryStep[],
): Omit<StoryBeat, "begins" | "after"> => ({
  ...{ id, story: "ida", notWith: CROWDS, needs: hasRooms(1) },
  comes: { from: 14 * HOUR, to: 16 * HOUR },
  start: startVisit(id),
  tryOut: { past: { [id]: past } },
})

export const IDA_BEATS: readonly StoryBeat[] = [
  {
    ...visit("ida-1", []),
    begins: ({ config }) => config.stories.fromDay,
  },
  {
    ...visit("ida-2", [["ida-1"]]),
    after: { beat: "ida-1", days: 4 },
    only: ({ state }) => state.stories?.ida?.case !== "hers",
  },
  {
    ...visit("ida-3", [["ida-1"], ["ida-2"]]),
    after: { beat: "ida-2", days: 4 },
    only: ({ state }) => state.stories?.ida?.case !== "hers",
  },
]

/** Her while she is a guest who hasn't got it. */
export const idaIn = (state: GameState): Guest | undefined =>
  state.guests.find(
    ({ named }) => named !== undefined && SEARCHING.includes(named),
  )

/** The state after an answer to her, or about her case, if it was one. */
export const answerInIda = (
  state: GameState,
  answer: Answer,
  config: Config,
): GameState => {
  const visit = VISIT_IDS.find((id) => underWay(state, id))
  if (visit && answer.choice === "askBack")
    return withDeed(state, visit, "gaveBack")
  const her = answer.line === "idaAsksForBus" && castOf(state, "ida")
  // What she says to it is said by her, and she gets up once it is.
  return her
    ? withMember(state, { ...her, since: state.step })
    : answerInCase(state, answer, config)
}

/** What she has to tell besides: that this is the wall, and what isn't hers. */
const stepRemembering = (
  state: GameState,
  visit: VisitId,
  config: Config,
): GameState => {
  const { who, has } = VISITS[visit]
  const { day, did } = beatOf(state, visit)!
  const her = guestCalled(state, who)
  if (!her || her.plan !== "stay" || isTalkedTo(state.players, her.id))
    return state
  const isIn = her.room === state.stories?.ida?.room
  if (visit === "ida-2" && isIn && !did.includes("wallKnown"))
    return withDeed(
      renamed(state, who, { toTell: "idaKnowsWall" }),
      ...([visit, "wallKnown"] as const),
    )
  const from = (day + 1) * MINUTES_PER_DAY + config.stories.ida.takesFrom
  if (!did.includes("tookThing") && timeOf(state, config) >= from)
    return withDeed(
      renamed(state, who, { toTell: has }),
      ...([visit, "tookThing"] as const),
    )
  // She says it as often as anybody asks, for nobody to miss it.
  return visit === "ida-3" && !her.toTell
    ? renamed(state, who, { toTell: "idaKnowsRoom" })
    : state
}

/** The state once a visit is over: what she took has to be bought anew, and her case is safe. */
const settled =
  (visit: VisitId, config: Config) =>
  (state: GameState): GameState => {
    const { did } = beatOf(state, visit)!
    const safe = keepCase(state)
    if (!did.includes("tookThing") || did.includes("gaveBack")) return safe
    const { spent } = safe
    const fines = (spent.fines ?? 0) + config.stories.ida.costs
    return { ...safe, spent: { ...spent, fines } }
  }

/** The state with her in the lobby, with the case in hand, once she has paid. */
const waitForBus = (world: World, state: GameState): GameState => {
  const her = state.guests.find(
    ({ named, plan }) =>
      named !== undefined && HAPPY.includes(named) && plan === "leave",
  )
  if (!her || castOf(state, "ida")) return state
  const out = putOut(
    world,
    state,
    her,
    { who: "ida", does: "comes" },
    her.says?.line,
  )
  const luggage = Object.fromEntries(
    Object.entries(out.luggage).filter(([id]) => pieceOf(id)?.owner !== her.id),
  )
  const held = { kind: "carried", by: "ida" } as const
  // It is all that she takes.
  return {
    ...{ ...out, luggage },
    keepsakes: { ...out.keepsakes, [SUITCASE]: held },
  }
}

/** Her in the lobby, until she is off to the bus. */
const stepBusStop = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const her = castOf(state, "ida")
  if (!her) return state
  if (isTalkedTo(state.players, "ida")) return state
  if (her.does === "comes")
    return settleDown(
      ...([world, state, her, "idaAsksForBus", config] as const),
    )
  if (her.does !== "leaves") {
    const isAnswered = her.toTell === undefined
    return isAnswered || isLate(state, her, config.stories.ida.sits, config)
      ? doing(state, upAgain(world, her), "leaves", "idaIsOff")
      : state
  }
  const gone = walkOut(world, state, her, config)
  return castOf(gone, "ida")
    ? gone
    : { ...gone, keepsakes: without(gone.keepsakes, SUITCASE) }
}

/** The state with her on her way in, every so many days, for as long as nobody has found it. */
const stepRegular = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const last = beatOf(state, "ida-3")
  if (!last?.over || !isCaseMissing(state)) return state
  const { comes, every } = config.stories.ida.regulars
  const today = todayOf(state, config)
  const at = today * MINUTES_PER_DAY + comes
  const { step, playFrom } = state
  const isTime =
    timeOf({ step: step - 1, playFrom }, config) < at &&
    timeOf(state, config) >= at
  return isTime &&
    today > last.day &&
    (today - last.day) % every === 0 &&
    roomsFreeOn(world, state, today, config).length > 0
    ? comeIn(world, withPanel(world, state, config), "idaRegular", config, {
        toTell: "idaKnowsRoom",
      })
    : state
}

/** What of all that goes on in a step. */
export const stepIda = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.stories?.ida) return state
  const seen = withDayOfCase(stepCaseAtDesk(state, idaIn(state)), config)
  const visit = VISIT_IDS.find((id) => underWay(seen, id))
  const told = visit
    ? overNextDay(
        stepRemembering(seen, visit, config),
        ...([visit, config, settled(visit, config)] as const),
      )
    : seen
  const waits = stepBusStop(world, waitForBus(world, told), config)
  return stepRegular(world, waits, config)
}
