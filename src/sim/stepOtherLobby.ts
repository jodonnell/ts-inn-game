import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { CALLS, callerAt, minutesWaited, waiterAt } from "./otherLobby"
import { hungUpBy, isOnLine, stepOutsideCall } from "./outsideCall"
import { withChanges } from "./shared"
import type { GameState, OtherLobby } from "./state"
import { isAsked } from "./talking"
import { timeOf } from "./clock"
import type { World } from "./world"

/*
 * What becomes of the two who wait for each other in two lobbies, from step to step: see
 * otherLobby.ts.
 */

/** The line that who rings is on, once it has been said, or undefined. */
const heardOf = (
  { players, step }: GameState,
  config: Config,
): LineId | undefined => {
  const talk = players.find((player) => player.talk?.guest === CALLS)?.talk
  return talk && isAsked(talk, step, config) ? talk.line : undefined
}

/** The state after their call: told which inn they are in, or sent astray, or not heard out. */
const called = (
  before: GameState,
  state: GameState,
  known: OtherLobby,
  config: Config,
): GameState => {
  const { ringsAt, missed, ...rest } = known
  const { step } = state
  const [was, heard] = [before, state].map((each) => heardOf(each, config))
  if (heard === "readsTheSign") {
    const says = { line: "isInAnother", since: step } as const
    return { ...state, otherLobby: { ...rest, found: step, says } }
  }
  // Also as they hang up, it has been seen to that they ring again.
  if (was === "signSaysNo") return state
  if (heard === "signSaysNo") {
    const next = Math.floor(timeOf(state, config)) + config.otherLobby.again
    const lost = (known.lost ?? 0) + 1
    return { ...state, otherLobby: { ...rest, lost, ringsAt: next } }
  }
  if (ringsAt === undefined) return state
  const caller = { id: CALLS, ...config.otherLobby, isToBeAnswered: true }
  const { phone, call } = stepOutsideCall(
    ...([caller, { ringsAt, missed }, before, state, config] as const),
  )
  const isOver = typeof call === "string"
  return {
    ...{ ...state, phone },
    otherLobby: isOver ? rest : { ...known, ...call },
  }
}

/** The state after a step in which who waits has something to say, or has had enough. */
const waited = (
  world: World,
  state: GameState,
  known: OtherLobby,
  config: Config,
): GameState => {
  const { step } = state
  const { worriesAfter, waits, waitsLonger } = config.otherLobby
  const { asked, says } = known
  const saying = (line: LineId, change: Partial<OtherLobby> = {}) => ({
    ...state,
    otherLobby: { ...known, ...change, says: { line, since: step } },
  })
  if (waiterAt(world, state, config)?.does !== "waits") return state
  const minutes = minutesWaited(world, state, config)
  // Not while somebody finds out where the other is
  const isOver =
    minutes >= waits + (asked ? waitsLonger : 0) && !isOnLine(state, CALLS)
  if (isOver) {
    const { ringsAt: _, missed: __, ...rest } = known
    void [_, __]
    const goodbye = { line: "leavesLobby", since: step } as const
    return { ...state, otherLobby: { ...rest, left: step, says: goodbye } }
  }
  if (minutes >= worriesAfter && !asked)
    return says?.line === "worriesInLobby" ? state : saying("worriesInLobby")
  return says ? state : saying("meetsInLobby")
}

/** The state at the end of a step, which began with `before`. */
export const stepOtherLobby = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { otherLobby: known, step } = state
  if (!known) return state
  if (known.left !== undefined || known.met !== undefined) {
    if (waiterAt(world, state, config)?.does !== "isGone") return state
    if ((callerAt(world, state, config)?.does ?? "isGone") !== "isGone")
      return state
    const { otherLobby: _, ...others } = state
    void _
    return others
  }
  const players = hungUpBy(CALLS, state, config)
  const now = withChanges<GameState>(state, { players })
  if (known.found === undefined) {
    const after = called(before, now, known, config)
    return after.otherLobby?.found === undefined && after.otherLobby
      ? waited(world, after, after.otherLobby, config)
      : after
  }
  if (callerAt(world, state, config)?.does !== "waits") return now
  const { tip, tipIfLost } = config.otherLobby
  const amount = known.lost === undefined ? tip : tipIfLost
  return {
    ...{ ...now, otherLobby: { ...known, met: step } },
    rewards: [...(state.rewards ?? []), { amount, paidAt: step }],
  }
}
