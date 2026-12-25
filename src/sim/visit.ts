import type { Config } from "./config"
import { MASTER_BEDROOM, type LineId } from "./dialogue"
import { endingAt, endingStartOf, VISITOR, type EndingPart } from "./ending"
import { wrongIn } from "./faults"
import { keysCarriedBy } from "./keys"
import { saidByLeader } from "./morningAfter"
import { ringsBy } from "./ringing"
import { withChanged } from "./shared"
import type { GameState, KeyHolder, Keys } from "./state"
import { withoutTalk, type Outcome, type TalkTap } from "./talking"
import { visitorAt } from "./visitor"
import type { Place, Rect, World } from "./world"
import { bodyOf, isInTalkingReach, isTalkedTo } from "./standing"

/*
 * Who has reserved the master bedroom waits at the desk for its key, and rings the bell:
 * see ending.ts. A player talks to them and gives them the key as to a guest, but they
 * are none. They want nothing else, no answer costs anything, and nobody can offer them
 * another room. If nobody serves them, they help themselves in the end.
 */

type When = Pick<GameState, "step" | "playFrom" | "players" | "visit">

/** Whether they wait at the desk, and still have no key. */
export const isWaiting = (state: When, config: Config): boolean =>
  endingAt(state, 0, config)?.part === "asks"

/** Whether they are on their way to the desk or wait there, so that their key is wanted. */
export const isKeyWanted = (state: When, config: Config): boolean =>
  isWaiting(state, config) || endingAt(state, 0, config)?.part === "comesIn"

/** Where they stand and wait, or null while they don't. */
export const waitsAt = (
  world: World,
  state: When,
  config: Config,
): Place | null =>
  isWaiting(state, config)
    ? (visitorAt(world, state, config)?.place ?? null)
    : null

/** Whether a player has their key in hand. */
export const hasTheirKey = (keys: Keys, playerId: string) =>
  keysCarriedBy(keys, playerId).includes(MASTER_BEDROOM)

/** Whether someone could talk to them from here, as to a guest who waits. */
export const canReachThem = (
  world: World,
  state: When,
  from: Place,
  config: Config,
): boolean => {
  const place = waitsAt(world, state, config)
  return (
    place !== null &&
    isInTalkingReach(world, from, { place, plan: "wait" }, config)
  )
}

/**
 * They as something to tap, if a player can reach them: to talk, unless somebody else
 * does, or to give them the key.
 */
export const visitorTapsFor = (
  world: World,
  state: When & Pick<GameState, "keys">,
  { id: playerId, place: from, talk }: GameState["players"][number],
  config: Config,
): (Rect & Readonly<{ tap: TalkTap }>)[] => {
  const place = waitsAt(world, state, config)
  if (!place || !canReachThem(world, state, from, config)) return []
  const isFree = !talk && !isTalkedTo(state.players, VISITOR)
  const isTheirHost = !talk || talk.guest === VISITOR
  const canGive = isTheirHost && hasTheirKey(state.keys, playerId)
  return isFree || canGive
    ? [{ ...bodyOf({ place }, config), tap: { kind: "talk", guest: VISITOR } }]
    : []
}

const ASKS = "hasReservation" satisfies LineId

type Serving = Pick<GameState, "players" | "keys" | "visit">

/** With the key of their room, from whoever had it but a guest. Nobody talks to them then. */
const served = <T extends Serving>(
  state: T,
  visit: NonNullable<GameState["visit"]>,
): T => {
  const { keys, players } = state
  const theirs: KeyHolder = { kind: "guest", id: VISITOR }
  const holder = keys[MASTER_BEDROOM]
  const isGuests =
    holder === undefined || (holder !== "rack" && holder.kind === "guest")
  return {
    ...state,
    visit,
    ...(!isGuests && { keys: { ...keys, [MASTER_BEDROOM]: theirs } }),
    players: players.map((player) =>
      player.talk?.guest === VISITOR ? withoutTalk(player) : player,
    ),
  }
}

/**
 * The state after a player's tap at them, or what came of a talk with them, by the step
 * it is seen in. It changes nothing if somebody settled before has given them the key, or
 * talks to them now.
 */
export const serve = <T extends Serving>(
  state: T,
  did: TalkTap | Outcome,
  playerId: string,
  step: number,
): T => {
  const { visit, players, keys } = state
  if (visit && "served" in visit) return state
  if (did.kind === "answered" || did.kind === "told")
    return visit ? state : { ...state, visit: { told: step } }
  if (did.kind !== "talk") return state
  if (hasTheirKey(keys, playerId)) return served(state, { served: step })
  const others = players.filter(({ id }) => id !== playerId)
  if (isTalkedTo(others, VISITOR)) return state
  const talk = { guest: VISITOR, line: ASKS, since: step } as const
  return {
    ...state,
    players: withChanged(players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}

/** The state after a step, with the key in their hand if they have waited for too long. */
export const helpedThemselves = (
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, visit } = state
  if (playFrom === null || (visit && "served" in visit)) return state
  return step - playFrom === endingStartOf("looks", state, config)
    ? served(state, { served: step, alone: true })
    : state
}

/** The step from which they ring, counted as states are, or null while they don't. */
const ringsFrom = (state: When, config: Config): number | null => {
  const { playFrom, visit, players } = state
  if (playFrom === null || !isWaiting(state, config)) return null
  if (isTalkedTo(players, VISITOR)) return null
  return visit && "told" in visit
    ? visit.told + config.ending.ringsAgainAfter
    : playFrom + endingStartOf("asks", state, config)
}

/** How often they have rung the bell of the desk by this state, or 0 while they don't. */
export const visitorRings = (state: When, config: Config): number => {
  const from = ringsFrom(state, config)
  if (from === null) return 0
  const { rings } = config.ending
  return rings.reduce((sum, each, i) => {
    const until = rings[i + 1]?.from ?? Infinity
    const steps = Math.min(state.step - from, until - 1) - each.from
    return sum + ringsBy(steps, each)
  }, 0)
}

/**
 * Since when they say that there is no rush, if they have by this state: after every
 * third burst, from the second on.
 */
export const reassuresSince = (state: When, config: Config): number | null => {
  const from = ringsFrom(state, config)
  if (from === null) return null
  const said = config.ending.rings.flatMap(({ from: begun, ...each }) => {
    const { every, dings, apart } = each
    const steps = state.step - from - begun - every - dings * apart
    const last = Math.floor(steps / (3 * every)) * 3 * every
    return steps < 0 ? [] : [state.step - steps + last]
  })
  return said.at(-1) ?? null
}

/**
 * What they say with nobody talking to them, since the step it began, or null for
 * nothing. They look whether their room is ready by the state as it is.
 */
export const saidByVisitor = (
  world: World,
  state: GameState,
  config: Config,
): Readonly<{ line: LineId; since: number }> | null => {
  const part = endingAt(state, 0, config)?.part
  const since = (from: EndingPart) =>
    state.playFrom! + endingStartOf(from, state, config)
  if (part === "asks") {
    const reassures = reassuresSince(state, config)
    return reassures === null ? null : { line: "noRush", since: reassures }
  }
  const { visit } = state
  const isAlone = visit !== null && "alone" in visit
  if (part === "looks" && isAlone)
    return { line: "helpsHimself", since: since("looks") }
  const isReady = !isAlone && wrongIn(world, state, MASTER_BEDROOM) === null
  if (part === "looks" && !isReady)
    return { line: "wontMind", since: since("looks") }
  if (part === "looks" || part === "getsKids")
    return { line: "getsTheKids", since: since(isReady ? "looks" : "getsKids") }
  return saidByLeader(world, state, config)
}
