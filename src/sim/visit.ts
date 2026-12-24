import type { Config } from "./config"
import { MASTER_BEDROOM, type LineId } from "./dialogue"
import { endingAt, endingStartOf } from "./ending"
import { keyCarriedBy } from "./keys"
import type { GameState, KeyHolder, Keys } from "./state"
import {
  bodyOf,
  isInTalkingReach,
  isTalkedTo,
  withoutTalk,
  type Outcome,
  type TalkTap,
} from "./talking"
import { VISITOR, visitorAt } from "./visitor"
import type { Place, Rect, World } from "./world"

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
  keyCarriedBy(keys, playerId) === MASTER_BEDROOM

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
  const talk = { guest: VISITOR, line: ASKS, since: step }
  return {
    ...state,
    players: players.map((player) =>
      player.id === playerId ? { ...player, talk } : player,
    ),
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

/** How many steps after somebody has answered them they ring again. */
const RINGS_AGAIN_AFTER = 200
/** Each burst has more dings, up to so many, so many steps apart, and comes sooner. */
const DINGS = { from: 4, to: 10, apart: 4 }
const BURSTS = { from: 180, sooner: 24, to: 80 }

/** When they ring, and when they say that there is no rush, in steps from when they begin. */
const ringing = (() => {
  const longest = 60 * 60
  const dings: number[] = []
  const says: number[] = []
  for (let [start, i] = [0, 0]; start < longest; i += 1) {
    const count = Math.min(DINGS.to, DINGS.from + i)
    for (let ding = 0; ding < count; ding += 1)
      dings.push(start + ding * DINGS.apart)
    if (i % 2 === 1) says.push(start + count * DINGS.apart)
    start += Math.max(BURSTS.to, BURSTS.from - i * BURSTS.sooner)
  }
  return { dings, says }
})()

/** The step from which they ring, counted as states are, or null while they don't. */
const ringsFrom = (state: When, config: Config): number | null => {
  const { playFrom, visit, players } = state
  if (playFrom === null || !isWaiting(state, config)) return null
  if (isTalkedTo(players, VISITOR)) return null
  return visit && "told" in visit
    ? visit.told + RINGS_AGAIN_AFTER
    : playFrom + endingStartOf("asks", state, config)
}

/** Whether they have rung the bell of the desk after a step and by this state. */
export const hasRung = (after: number, state: When, config: Config) => {
  const from = ringsFrom(state, config)
  return (
    from !== null &&
    ringing.dings.some(
      (ding) => from + ding > after && from + ding <= state.step,
    )
  )
}

/** Since when they say that there is no rush, if they have by this state. */
export const reassuresSince = (state: When, config: Config): number | null => {
  const from = ringsFrom(state, config)
  const at = ringing.says.findLast((each) => from! + each <= state.step)
  return from === null || at === undefined ? null : from + at
}
