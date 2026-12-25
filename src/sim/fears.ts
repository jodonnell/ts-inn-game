import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import type { Guest } from "./state"

/*
 * What guests are afraid of in their room, a mouse or a bat: what they scream about it,
 * and what it costs them. What they do is the same for both, see panic.ts.
 */

type Rules = Pick<
  Config["panic"],
  "lasts" | "atOnceMinutes" | "costsAfter" | "costsMoreAfter"
>
/** What is kept of it: how long it has been there, and since when it is out. */
type Kept = Readonly<{ steps?: number; outAt?: number }>

export type Fear = Readonly<{
  /** What they scream, the first of them as they burst out of their door, */
  screams: readonly [LineId, ...LineId[]]
  /** to a player who presses at them, and as it comes out to them. */
  pleads: LineId
  comes: LineId
  /** What they say through their door once they are rid of it, and if that was at once. */
  over: LineId
  overAtOnce: LineId
  /** Whether they run home at their bedtime, though it is still there. */
  bedtimeEndsIt: boolean
  rulesOf: (config: Config) => Rules
  keptOf: (guest: Guest) => Kept
  /** The guest with this kept of it instead. */
  keep: (
    guest: Guest,
    kept: Readonly<{ steps: number; outAt?: number }>,
  ) => Guest
}>

const costsOf = (fear: Fear, guest: Guest, config: Config): number => {
  const { costsAfter, costsMoreAfter } = fear.rulesOf(config)
  const { steps = 0 } = fear.keptOf(guest)
  return [costsAfter, costsMoreAfter].filter(
    (minutes) => steps >= stepsIn(minutes, config),
  ).length
}

const withCosts = (fear: Fear) => ({
  ...fear,
  /** How many times over it has cost its guest something by now. */
  costsOf: (guest: Guest, config: Config) => costsOf(fear, guest, config),
  /** How many steps with it are counted: until it costs them no more. */
  mostSteps: (config: Config): number =>
    stepsIn(fear.rulesOf(config).costsMoreAfter, config),
  /** Whether it was out of their room so soon that they are pleased. */
  isOverAtOnce: (guest: Guest, config: Config): boolean => {
    const { steps, outAt } = fear.keptOf(guest)
    if (steps === undefined || outAt === undefined) return false
    return steps <= stepsIn(fear.rulesOf(config).atOnceMinutes, config)
  },
})

export const MOUSE = withCosts({
  screams: ["mouse", "mouseIsHuge", "mouseLookedAtMe", "mouseOnMyFoot"],
  ...{ pleads: "getItOut", comes: "mouseComes" },
  ...{ over: "mouseOut", overAtOnce: "mouseOutAtOnce", bedtimeEndsIt: true },
  rulesOf: ({ panic }) => panic,
  keptOf: ({ mouseSteps, helpedAt }) => ({
    steps: mouseSteps,
    outAt: helpedAt,
  }),
  keep: ({ mouseSteps: _, helpedAt: __, ...guest }, { steps, outAt }) => {
    void [_, __]
    const isOut = outAt !== undefined
    return { ...guest, mouseSteps: steps, ...(isOut && { helpedAt: outAt }) }
  },
})

export const BAT = withCosts({
  screams: ["bat", "batInMyHair", "batLovesMyLamp", "notSleepingInThere"],
  ...{ pleads: "putOutTheLight", comes: "batComes" },
  ...{ over: "batOut", overAtOnce: "batOutAtOnce", bedtimeEndsIt: false },
  rulesOf: ({ bat }) => bat.fear,
  keptOf: ({ bat }) => bat ?? {},
  keep: (guest, bat) => ({ ...guest, bat }),
})

/** What they scream of a mouse that came for the rubbish in their room: see rubbishMouse.ts. */
export const RUBBISH_SCREAMS = [
  ...([MOUSE.screams[0], "mouseHasNapkin", "mouseInMyBin"] as const),
  "mouseLookedAtMe",
] as const satisfies readonly LineId[]

/** All that is screamed as somebody bursts out of their door. */
export const FIRST_SCREAMS: readonly LineId[] = [MOUSE, BAT].map(
  ({ screams }) => screams[0],
)

/**
 * What a guest in a panic is afraid of. A mouse comes to a room once in a game, and a bat
 * only to one whose mouse has gone, so whoever has met a bat is out for that.
 */
export const fearOf = ({ bat }: Pick<Guest, "bat">) => (bat ? BAT : MOUSE)
