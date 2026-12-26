import { saidAside } from "./aside"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { ChoiceId, LineId } from "./dialogue"
import { freeLook } from "./looks"
import { randomBelow } from "@/src/shared/sim/random"
import { isInReach } from "./reach"
import { withChanged } from "./shared"
import { lineSteps } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, OtherInn, OtherLobby, Player } from "./state"
import { stepsInside, strangerAt, type Stranger } from "./stranger"
import { roomAt, type World } from "./world"

/*
 * Somebody waits in the lobby for somebody who rings from the lobby, as they say, but it is
 * that of another inn, on some later days: see laterEvents.ts. Players ask what there is to
 * see or hear there, and tell from it which inn it is. Then they come over. Told the wrong
 * one, they ring again, and all the while whoever waits gets more worried.
 *
 * Neither is a guest: see stranger.ts. What changes from step to step is in
 * stepOtherLobby.ts.
 */

/** Who waits in the lobby, and who rings, for who talks to them. No guest has these ids. */
export const WAITS = "waits-in-lobby"
export const CALLS = "in-other-lobby"

/** Where they can be, */
export const OTHER_INNS = [
  ...(["mill", "lighthouse", "stag"] as const),
] as const satisfies readonly OtherInn[]

/** and the answer that says so. */
export const IT_IS = {
  ...{ mill: "itsTheMill", lighthouse: "itsTheLighthouse", stag: "itsTheStag" },
} as const satisfies Record<OtherInn, ChoiceId>

/** What they say there: as they ring, as they ring again, and what they see and hear. */
export const LINES_OF: Readonly<
  Record<
    OtherInn,
    Readonly<Record<"first" | "again" | "sees" | "hears", LineId>>
  >
> = {
  mill: {
    ...{ first: "inMillLobby", again: "backInMillLobby" },
    ...{ sees: "seesMill", hears: "hearsMill" },
  },
  lighthouse: {
    ...{ first: "inLighthouseLobby", again: "backInLighthouseLobby" },
    ...{ sees: "seesLighthouse", hears: "hearsLighthouse" },
  },
  stag: {
    ...{ first: "inStagLobby", again: "backInStagLobby" },
    ...{ sees: "seesStag", hears: "hearsStag" },
  },
}

/** What they say first as somebody takes their call. */
export const callersLine = ({ inn, lost }: OtherLobby): LineId =>
  LINES_OF[inn][lost === undefined ? "first" : "again"]

/** What a tap beside who waits does: say that who they wait for will be found. */
export type WaiterTap = Readonly<{ kind: "calmWaiting" }>

type Known = Pick<GameState, "otherLobby" | "step">

/** What the two say to each other once they have met, one after the other. */
export const metLines = (met: number, config: Config) => {
  const answers = met + lineSteps("findsThem", config)
  return {
    [CALLS]: { line: "findsThem", since: met },
    [WAITS]: { line: "wasHereAllAlong", since: answers },
    over: answers + lineSteps("wasHereAllAlong", config),
  } as const
}

/** Since when they are on their way out, if they are: once all has been said. */
const leavesAt = ({ left, met }: OtherLobby, config: Config) =>
  met !== undefined
    ? metLines(met, config).over
    : left === undefined
      ? undefined
      : left + lineSteps("leavesLobby", config)

/** Where who waits is and what they do, or null while nobody does. */
export const waiterAt = (
  world: World,
  { otherLobby, step }: Known,
  config: Config,
): Stranger | null =>
  otherLobby
    ? strangerAt(
        world,
        { comes: otherLobby.since, leaves: leavesAt(otherLobby, config) },
        ...([step, config] as const),
      )
    : null

/** The same for who has rung, once they know where to go. */
export const callerAt = (
  world: World,
  { otherLobby, step }: Known,
  config: Config,
): Stranger | null => {
  if (otherLobby?.found === undefined) return null
  const comes = otherLobby.found + stepsIn(config.otherLobby.comesAfter, config)
  const leaves = leavesAt(otherLobby, config)
  const visit = { comes, leaves, isSecond: true }
  return strangerAt(world, visit, step, config)
}

/** For how many minutes they have waited. */
export const minutesWaited = (
  world: World,
  { otherLobby, step }: Known,
  config: Config,
): number =>
  otherLobby
    ? (step - otherLobby.since - stepsInside(world, config)) /
      stepsIn(1, config)
    : 0

/** What a tap beside who waits does, until they have been told or have given up. */
export const waiterTapOf = (
  world: World,
  state: Known,
  { place }: Player,
  config: Config,
): WaiterTap | null => {
  const { otherLobby } = state
  const waiter = waiterAt(world, state, config)
  if (!otherLobby || waiter?.does !== "waits") return null
  const { asked, found, left } = otherLobby
  if (asked || found !== undefined || left !== undefined) return null
  const isNear =
    roomAt(world, waiter.place) === roomAt(world, place) &&
    isInReach(place, bodyOf(waiter, config), config)
  return isNear ? { kind: "calmWaiting" } : null
}

/** The state after such a tap, if nobody settled before them has said so. */
export const calmWaiting = <
  T extends Pick<GameState, "otherLobby" | "players">,
>(
  state: T,
  by: string,
  since: number,
  config: Config,
): T => {
  const { otherLobby, players } = state
  if (!otherLobby || otherLobby.asked || otherLobby.left !== undefined)
    return state
  const says = {
    line: "staysInLobby",
    since: since + config.replySteps,
  } as const
  return {
    ...{ ...state, otherLobby: { ...otherLobby, asked: true, says } },
    players: withChanged(players, by, (player) =>
      saidAside(player, "weWillFindThem", since),
    ),
  }
}

/** The state in which somebody comes in to wait for somebody who will ring. */
export const meetInLobby = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.otherLobby) return state
  const { value, random } = randomBelow(state.random, OTHER_INNS.length)
  const one = freeLook(state, config)
  const other = freeLook(state, config, [one])
  return {
    ...{ ...state, random },
    otherLobby: {
      ...{ inn: OTHER_INNS[value], looks: [one, other], since: state.step },
      ringsAt: Math.floor(timeOf(state, config)) + config.otherLobby.ringsAfter,
    },
  }
}
